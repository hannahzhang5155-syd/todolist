export function carryForward(tasks, targetDateKey) {
  const sourceDateKey = Object.keys(tasks)
    .filter(key => key < targetDateKey && tasks[key].length)
    .sort().at(-1);
  if (!sourceDateKey) return false;
  const sourceTasks = tasks[sourceDateKey] || [];
  const targetTasks = tasks[targetDateKey] || [];
  const incompleteSourceTasks = sourceTasks.filter((task) => !task.completed);
  const incompleteSourceIds = new Set(incompleteSourceTasks.map((task) => task.id));
  const nextTargetTasks = targetTasks.filter(
    (task) => task.completed || !task.carriedFrom || task.carriedFrom > sourceDateKey || incompleteSourceIds.has(task.id),
  );
  const existingTargetIds = new Set(nextTargetTasks.map((task) => task.id));

  for (const task of incompleteSourceTasks) {
    if (!existingTargetIds.has(task.id)) {
      existingTargetIds.add(task.id);
      nextTargetTasks.push({ ...task, completed: false, carriedFrom: sourceDateKey });
    }
  }

  const changed = JSON.stringify(nextTargetTasks) !== JSON.stringify(targetTasks);
  if (changed) tasks[targetDateKey] = nextTargetTasks;
  return changed;
}
