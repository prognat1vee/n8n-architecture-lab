import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { deepStrictEqual } from 'node:assert';

const directory = new URL('../examples/', import.meta.url);
export const examples = readdirSync(directory, { withFileTypes: true })
  .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();

function readExample(name, file) {
  if (!examples.includes(name)) throw new Error('Неизвестный пример');
  const path = new URL('../examples/' + name + '/' + file, import.meta.url);
  return JSON.parse(readFileSync(path, 'utf8'));
}

// Локальный прогон линейных графов из этого репозитория. Поддерживаются
// только Manual Trigger и Code с одним входным item.
export function runExample(name, changeInput = value => value) {
  const { nodes, connections } = readExample(name, 'workflow.json');
  const trigger = nodes.find(node => node.type === 'n8n-nodes-base.manualTrigger');
  const visited = new Set([trigger.name]);
  let current = trigger;
  let items = [{ json: {} }];
  while (connections[current.name]) {
    const outputs = connections[current.name].main;
    deepStrictEqual(outputs.map(branch => branch.length), [1]);
    const [edge] = outputs[0];
    current = nodes.find(node => node.name === edge.node);
    if (!current || visited.has(current.name) || current.type !== 'n8n-nodes-base.code') {
      throw new Error('Ожидался следующий Code-узел линейного графа');
    }
    const stage = new Function('$input', current.parameters.jsCode);
    items = stage({ first: () => items[0] });
    if (visited.size === 1) items = [{ json: changeInput(items[0].json) }];
    visited.add(current.name);
  }
  deepStrictEqual(visited.size, nodes.length);
  return items[0].json;
}

export function expected(name) {
  return readExample(name, 'expected.json');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const name of examples) {
    const result = runExample(name);
    deepStrictEqual(result, expected(name));
    console.log(name, JSON.stringify(result, null, 2));
  }
}
