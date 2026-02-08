import { Store } from 'redux'
import debounce from 'lodash/debounce'
import { createSelector } from 'reselect'
import { TaskStatus, IState, ITaskItem } from '../../common/types'
import actions from './actionCreaters'
import { imagineAPI } from '../../bridge/web'

const maxRunningNum = Math.max((navigator.hardwareConcurrency || 2) - 1, 1)

// Memoized selectors to avoid recalculating on every state change
const selectTasks = (state: IState) => state.tasks

const selectActiveTaskCount = createSelector(
  selectTasks,
  (tasks) => tasks.filter(
    (task) => task.status === TaskStatus.PENDING || task.status === TaskStatus.PROCESSING,
  ).length,
)

const selectFirstPendingTask = createSelector(
  selectTasks,
  (tasks) => tasks.find((task) => task.status === TaskStatus.PENDING) || null,
)

export default class JobRunner {
  private runningNum = 0
  private maxTaskNum = 0
  private lastActiveCount = 0

  private store?: Store<IState>

  trigger = debounce(() => {
    if (this.runningNum >= maxRunningNum) return
    this.start()
  }, 100)

  watch(store: Store<IState>) {
    this.store = store
    store.subscribe(() => {
      // Only trigger when active task count changes (new pending tasks appear)
      const state = store.getState()
      const activeCount = selectActiveTaskCount(state)
      if (activeCount !== this.lastActiveCount) {
        this.lastActiveCount = activeCount
        this.trigger()
      }
    })
  }

  private setProgressBar() {
    const { store } = this
    if (!store) return

    const state = store.getState()
    const taskCount = selectActiveTaskCount(state)

    if (taskCount === 0) {
      this.maxTaskNum = 0
      // @ts-ignore
      imagineAPI?.ipcSend('setProgressBar', -1)
    } else {
      this.maxTaskNum = Math.max(this.maxTaskNum, taskCount)
      const progress = 1 - taskCount / this.maxTaskNum
      // @ts-ignore
      imagineAPI?.ipcSend('setProgressBar', progress)
    }
  }

  private pickPendingTask(): ITaskItem | null {
    const { store } = this
    if (!store) return null
    const state = store.getState()
    return selectFirstPendingTask(state)
  }

  private async start() {
    this.runningNum += 1
    const { store } = this
    if (!store) return
    this.setProgressBar()

    // eslint-disable-next-line no-constant-condition
    while (true) {
      const task = this.pickPendingTask()

      if (!task) break

      try {
        store.dispatch(actions.taskOptimizeStart(task.id))
        const optimized = await imagineAPI.optimize(task)
        store.dispatch(actions.taskOptimizeSuccess(task.id, optimized))
      } catch (err) {
        imagineAPI?.logger.error(err)
        store.dispatch(actions.taskOptimizeFail(task.id))
      }
      this.setProgressBar()
    }

    this.runningNum -= 1
  }
}
