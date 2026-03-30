import * as crypto from 'crypto';

const RANDOM_NAMES = [
  'Alice', 'Bob', 'Charlie', 'Diana', 'Eve', 'Frank',
  'Grace', 'Hector', 'Ivy', 'Jack', 'Karen', 'Leo',
  'Mia', 'Noah', 'Olivia', 'Paul', 'Quinn', 'Rosa',
  'Sam', 'Tina', 'Uma', 'Victor', 'Wendy', 'Xander',
  'Yara', 'Zane'
];

function generateUUID(): string {
  const bytes = crypto.randomBytes(16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32)
  ].join('-');
}

function resolveTemplateVar(variable: string): string {
  switch (variable) {
    case 'random.id':
      return String(Math.floor(Math.random() * 100000) + 1);
    case 'random.uuid':
      return generateUUID();
    case 'random.name':
      return RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)];
    case 'timestamp':
      return String(Date.now());
    case 'date':
      return new Date().toISOString();
    default:
      return `{{${variable}}}`;
  }
}

/**
 * Replace {{template}} variables in a string.
 */
function replaceTemplates(value: string): string {
  return value.replace(/\{\{(\w+(?:\.\w+)*)\}\}/g, (_, varName: string) => {
    return resolveTemplateVar(varName);
  });
}

/**
 * Replace :param placeholders with extracted URL params, then resolve {{templates}}.
 */
export function applyTemplates(
  body: unknown,
  params: Record<string, string>,
  query: Record<string, string>
): unknown {
  if (body === null || body === undefined) return body;

  if (typeof body === 'string') {
    let result = body;
    // Replace :param references
    for (const [key, value] of Object.entries(params)) {
      result = result.replace(new RegExp(`:${key}`, 'g'), value);
    }
    // Replace {{query.xxx}} references
    for (const [key, value] of Object.entries(query)) {
      result = result.replace(new RegExp(`\\{\\{query\\.${key}\\}\\}`, 'g'), value);
    }
    // Replace {{template}} variables
    result = replaceTemplates(result);
    return result;
  }

  if (Array.isArray(body)) {
    return body.map(item => applyTemplates(item, params, query));
  }

  if (typeof body === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
      result[key] = applyTemplates(value, params, query);
    }
    return result;
  }

  // numbers, booleans — pass through
  return body;
}
