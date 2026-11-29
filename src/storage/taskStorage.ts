import AsyncStorage from '@react-native-async-storage/async-storage';
import { scheduleTaskAlarm, cancelTaskAlarm } from '../notifications/notificationHelper';

const TASKS_KEY = 'tasks';
const HISTORY_KEY = 'task_history';

export type TaskCategory =
  | 'health'
  | 'work'
  | 'shopping'
  | 'personal'
  | 'habits'
  | 'future';

export type TaskPriority = 'high' | 'medium' | 'low';
export type RepeatType = 'once' | 'daily';

export interface Task {
  id: string;
  title: string;
  description: string;
  category: TaskCategory;
  priority: TaskPriority;
  reminderTime: string;
  repeatType: RepeatType;
  isCompleted: boolean;
  lastCompletedDate: string | null;
  createdAt: string;
  completedAt: string | null;
  notificationId: string | null;
}

export interface HistoryItem {
  id: string;
  taskId: string;
  title: string;
  description: string;
  category: TaskCategory;
  priority: TaskPriority;
  completedAt: string;
}

export type SaveTaskInput = Omit<
  Task,
  | 'id'
  | 'isCompleted'
  | 'createdAt'
  | 'completedAt'
  | 'lastCompletedDate'
  | 'notificationId'
> & {
  id?: string;
  notificationId?: string | null;
  isCompleted?: boolean;
};

// Serializes mutating operations to prevent read-modify-write race conditions.
let writeQueue: Promise<unknown> = Promise.resolve();

const enqueueWrite = <T>(fn: () => Promise<T>): Promise<T> => {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => undefined);
  return next;
};

export const toLocalDateString = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const toSafeLocalDateString = (isoOrDateStr: string): string | null => {
  const parsed = new Date(isoOrDateStr);
  return Number.isNaN(parsed.getTime()) ? null : toLocalDateString(parsed);
};

const parseJson = <T>(value: string | null, fallback: T): T => {
  if (!value) return fallback;

  try {
    return JSON.parse(value) as T;
  } catch (error) {
    console.error('Error parsing stored data:', error);
    return fallback;
  }
};

const sortHistoryDesc = (items: HistoryItem[]): HistoryItem[] =>
  [...items].sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );

// Keeps the latest completion per task per local calendar day.
const dedupeHistory = (items: HistoryItem[]): HistoryItem[] => {
  const sorted = sortHistoryDesc(items);
  const seen = new Set<string>();
  const result: HistoryItem[] = [];

  for (const item of sorted) {
    const dateStr = toSafeLocalDateString(item.completedAt) ?? item.completedAt;
    const key = `${item.taskId}:${dateStr}`;
    if (seen.has(key)) continue;

    seen.add(key);
    result.push(item);
  }

  return result;
};

export const getAllTasks = async (): Promise<Task[]> => {
  try {
    const raw = await AsyncStorage.getItem(TASKS_KEY);
    return parseJson<Task[]>(raw, []);
  } catch (error) {
    console.error('Error getting tasks:', error);
    return [];
  }
};

const writeAllTasks = async (tasks: Task[]): Promise<void> => {
  await AsyncStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
};

const readHistory = async (): Promise<HistoryItem[]> => {
  const raw = await AsyncStorage.getItem(HISTORY_KEY);
  return parseJson<HistoryItem[]>(raw, []);
};

const writeHistory = async (history: HistoryItem[]): Promise<void> => {
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(dedupeHistory(history)));
};

const createTaskId = (): string =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const saveTask = async (input: SaveTaskInput): Promise<Task | undefined> => {
  return enqueueWrite(async () => {
    try {
      const existingTasks = await getAllTasks();
      const existingTask = input.id
        ? existingTasks.find(t => t.id === input.id)
        : undefined;

      let task: Task;

      if (existingTask) {
        const scheduleChanged =
          existingTask.reminderTime !== input.reminderTime ||
          existingTask.repeatType !== input.repeatType;

        let notificationId =
          input.notificationId !== undefined
            ? input.notificationId
            : existingTask.notificationId;

        if (scheduleChanged && existingTask.notificationId) {
          await cancelTaskAlarm(existingTask.notificationId);
          notificationId = null;
        }

        task = {
          ...existingTask,
          title: input.title,
          description: input.description ?? '',
          category: input.category,
          priority: input.priority,
          reminderTime: input.reminderTime,
          repeatType: input.repeatType,
          isCompleted: input.isCompleted ?? existingTask.isCompleted,
          notificationId,
        };
      } else {
        const nowIso = new Date().toISOString();
        task = {
          id: createTaskId(),
          title: input.title,
          description: input.description ?? '',
          category: input.category,
          priority: input.priority,
          reminderTime: input.reminderTime,
          repeatType: input.repeatType,
          isCompleted: input.isCompleted ?? false,
          lastCompletedDate: null,
          createdAt: nowIso,
          completedAt: null,
          notificationId: input.notificationId ?? null,
        };
      }

      if (!task.notificationId && !task.isCompleted) {
        const scheduledId = await scheduleTaskAlarm(task);
        if (scheduledId) {
          task.notificationId = scheduledId;
        }
      }

      const nextTasks = existingTask
        ? existingTasks.map(t => (t.id === task.id ? task : t))
        : [...existingTasks, task];

      await writeAllTasks(nextTasks);
      return task;
    } catch (error) {
      console.error('Error saving task:', error);
      return undefined;
    }
  });
};

export const setTaskNotificationId = async (
  taskId: string,
  notificationId: string | null
): Promise<void> => {
  return enqueueWrite(async () => {
    try {
      const tasks = await getAllTasks();
      let changed = false;

      const nextTasks = tasks.map(task => {
        if (task.id !== taskId || task.notificationId === notificationId) {
          return task;
        }
        changed = true;
        return { ...task, notificationId };
      });

      if (changed) {
        await writeAllTasks(nextTasks);
      }
    } catch (error) {
      console.error('Error saving notification id:', error);
    }
  });
};

export const completeTask = async (taskId: string): Promise<void> => {
  return enqueueWrite(async () => {
    try {
      const tasks = await getAllTasks();
      const target = tasks.find(item => item.id === taskId);
      if (!target) return;

      const isDaily = target.repeatType === 'daily';
      const now = new Date();
      const today = toLocalDateString(now);
      const nowIso = now.toISOString();

      if (!isDaily && target.isCompleted) return;
      if (isDaily && target.lastCompletedDate === today) return;

      if (!isDaily && target.notificationId) {
        await cancelTaskAlarm(target.notificationId);
      }

      const nextTasks = tasks.map(item => {
        if (item.id !== taskId) return item;

        if (isDaily) {
          return {
            ...item,
            lastCompletedDate: today,
            isCompleted: false,
            completedAt: null,
          };
        }

        return {
          ...item,
          isCompleted: true,
          completedAt: nowIso,
          notificationId: null,
        };
      });

      await writeAllTasks(nextTasks);

      const history = await readHistory();
      const alreadyLoggedToday = history.some(
        item =>
          item.taskId === taskId &&
          toSafeLocalDateString(item.completedAt) === today
      );

      if (!alreadyLoggedToday) {
        const entry: HistoryItem = {
          id: `${taskId}-${now.getTime()}`,
          taskId,
          title: target.title,
          description: target.description,
          category: target.category,
          priority: target.priority,
          completedAt: nowIso,
        };
        await writeHistory([entry, ...history]);
      }
    } catch (error) {
      console.error('Error completing task:', error);
    }
  });
};

export const deleteTask = async (taskId: string): Promise<void> => {
  return enqueueWrite(async () => {
    try {
      const tasks = await getAllTasks();
      const target = tasks.find(task => task.id === taskId);
      if (!target) return;

      if (target.notificationId) {
        await cancelTaskAlarm(target.notificationId);
      }

      await writeAllTasks(tasks.filter(task => task.id !== taskId));
    } catch (error) {
      console.error('Error deleting task:', error);
    }
  });
};

export const getTodayTasks = async (): Promise<Task[]> => {
  try {
    const [tasks, today] = await Promise.all([
      getAllTasks(),
      Promise.resolve(toLocalDateString(new Date())),
    ]);

    return tasks.filter(task => {
      if (task.repeatType === 'daily') {
        return task.lastCompletedDate !== today;
      }
      if (task.isCompleted) return false;

      const reminderDate = toSafeLocalDateString(task.reminderTime);
      return reminderDate !== null && reminderDate <= today;
    });
  } catch (error) {
    console.error('Error getting today tasks:', error);
    return [];
  }
};

export const getUpcomingTasks = async (): Promise<Task[]> => {
  try {
    const tasks = await getAllTasks();
    const today = toLocalDateString(new Date());

    return tasks.filter(task => {
      if (task.isCompleted || task.repeatType === 'daily') return false;

      const reminderDate = toSafeLocalDateString(task.reminderTime);
      return reminderDate !== null && reminderDate > today;
    });
  } catch (error) {
    console.error('Error getting upcoming tasks:', error);
    return [];
  }
};

export const getAllPendingTasks = async (): Promise<Task[]> => {
  try {
    const tasks = await getAllTasks();
    const today = toLocalDateString(new Date());

    return tasks.filter(task => {
      if (task.repeatType === 'daily') {
        return task.lastCompletedDate !== today;
      }
      return !task.isCompleted;
    });
  } catch (error) {
    console.error('Error getting pending tasks:', error);
    return [];
  }
};

export const getHistory = async (): Promise<HistoryItem[]> => {
  try {
    const history = await readHistory();
    return dedupeHistory(history);
  } catch (error) {
    console.error('Error getting history:', error);
    return [];
  }
};
