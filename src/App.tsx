import { useRef, useState } from 'react';
import type { FormEvent } from 'react';

export interface Task {
  id: string;
  text: string;
  done: boolean;
}

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [input, setInput] = useState<string>('');
  const inputRef = useRef<HTMLInputElement>(null);

  const addTask = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setTasks((prev) => [...prev, { id: crypto.randomUUID(), text, done: false }]);
    setInput('');
    inputRef.current?.focus();
  };

  const toggleTask = (id: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const remaining = tasks.filter((t) => !t.done).length;

  return (
    <main className="app">
      <h1>TODO</h1>
      <form onSubmit={addTask}>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="やることを入力"
          aria-label="やること"
        />
        <button type="submit">追加</button>
      </form>
      <p className="remaining" role="status">残り {remaining} 件</p>
      <ul>
        {tasks.map((task) => (
          <li key={task.id} className={task.done ? 'done' : ''}>
            <input
              type="checkbox"
              checked={task.done}
              onChange={() => toggleTask(task.id)}
              aria-label={`${task.text} を完了にする`}
            />
            <span>{task.text}</span>
            <button type="button" className="del" onClick={() => deleteTask(task.id)} aria-label={`${task.text} を削除`}>
              ×
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
