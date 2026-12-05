// Internal import on purpose: this is the exact parser bingo's CLI runs on our
// schema. It only maps a subset of Zod types to value-taking flags, so a z.enum
// `kind` was dropped and `--kind web` parsed as the boolean `kind: true`,
// silently scaffolding a library. Exercising the real parser catches a revert.
import { parseZodArgs } from 'bingo/lib/cli/parsers/parseZodArgs.js';

import template from '../src/template.ts';

test('bingo parses --kind web as the string "web", not a boolean', () => {
  const values = parseZodArgs(
    ['--kind', 'web', '--name', '@k8o/sample-ui'],
    template.options,
  );

  expect(values.kind).toBe('web');
  expect(values.name).toBe('@k8o/sample-ui');
});

test('library kind emits a package.json carrying the name', async () => {
  const { files } = await template.produce({
    options: { kind: 'library', name: '@k8o/sample' },
  });

  expect(JSON.stringify(files?.['package.json'])).toContain('@k8o/sample');
  expect(files?.['vite.config.ts']).toBeTruthy();
  expect(files?.['.github']).toBeTruthy();
});

const fileAt = (directory: unknown, ...path: string[]): unknown => {
  let entry: unknown = directory;
  for (const name of path) {
    if (typeof entry !== 'object' || entry === null) return undefined;
    entry = Object.getOwnPropertyDescriptor(entry, name)?.value;
  }
  return entry;
};

test.each(['library', 'web'] as const)(
  '%s kind pins the k8owl caller to a digest of main that Renovate can bump',
  async (kind) => {
    const { files } = await template.produce({
      options: { kind, name: '@k8o/sample' },
    });

    expect(fileAt(files, '.github', 'workflows', 'k8owl.yml')).toMatch(
      /^ {4}uses: k35o\/k8owl\/\.github\/workflows\/review\.yml@[0-9a-f]{40} # main$/mu,
    );
  },
);

test('library kind has k8owl review with the TypeScript instructions', async () => {
  const { files } = await template.produce({
    options: { kind: 'library', name: '@k8o/sample' },
  });

  expect(fileAt(files, '.github', 'workflows', 'k8owl.yml')).toMatch(
    /^ {6}instructions: default,typescript$/mu,
  );
});

test('web kind has k8owl review with the React instructions', async () => {
  const { files } = await template.produce({
    options: { kind: 'web', name: '@k8o/sample-ui' },
  });

  expect(fileAt(files, '.github', 'workflows', 'k8owl.yml')).toMatch(
    /^ {6}instructions: default,react,typescript$/mu,
  );
});

test('web kind emits packages/ and apps/', async () => {
  const { files } = await template.produce({
    options: { kind: 'web', name: '@k8o/sample-ui' },
  });

  expect(JSON.stringify(files?.['package.json'])).toContain('sample-ui');
  expect(files?.['packages']).toBeTruthy();
  expect(files?.['apps']).toBeTruthy();
});
