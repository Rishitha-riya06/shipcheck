const { parseDockerfile } = require('../src/rules/parser');

describe('parseDockerfile', () => {
  test('handles empty input', () => {
    const result = parseDockerfile('');
    expect(result).toEqual({ stages: [], globalArgs: [] });
  });

  test('handles whitespace-only input', () => {
    const result = parseDockerfile('   \t\n');
    expect(result).toEqual({ stages: [], globalArgs: [] });
  });

  test('handles comments and blank lines', () => {
    const result = parseDockerfile(`# comment

# another comment
FROM alpine
`);
    expect(result).toEqual({
      stages: [{ image: 'alpine', name: null, instructions: [] }],
      globalArgs: [],
    });
  });

  test('handles line continuation with backslash', () => {
const result = parseDockerfile(['FROM alpine', 'RUN echo hello \\', 'world', ''].join('\n'));    expect(result).toEqual({
      stages: [
        {
          image: 'alpine',
          name: null,
          instructions: [{ cmd: 'RUN', args: 'echo hello world', line: 2 }],
        },
      ],
      globalArgs: [],
    });
  });

  test('handles multi-stage build with FROM', () => {
    const result = parseDockerfile(`FROM alpine
FROM busybox
`);
    expect(result).toEqual({
      stages: [
        { image: 'alpine', name: null, instructions: [] },
        { image: 'busybox', name: null, instructions: [] },
      ],
      globalArgs: [],
    });
  });

  test('handles FROM with AS stage name', () => {
    const result = parseDockerfile('FROM alpine AS builder\n');
    expect(result).toEqual({
      stages: [{ image: 'alpine', name: 'builder', instructions: [] }],
      globalArgs: [],
    });
  });

  test('handles ARG before any FROM', () => {
    const result = parseDockerfile('ARG VERSION=1.0\nFROM alpine\n');
    expect(result).toEqual({
      globalArgs: [{ cmd: 'ARG', args: 'VERSION=1.0', line: 1 }],
      stages: [{ image: 'alpine', name: null, instructions: [] }],
    });
  });

  test('handles CRLF line endings', () => {
    const result = parseDockerfile('FROM alpine\r\nRUN echo hello\r\n');
    expect(result).toEqual({
      stages: [{ image: 'alpine', name: null, instructions: [{ cmd: 'RUN', args: 'echo hello', line: 2 }] }],
      globalArgs: [],
    });
  });

  test('handles empty input with CRLF', () => {
    const result = parseDockerfile('\r\n\r\n');
    expect(result).toEqual({ stages: [], globalArgs: [] });
  });
});
