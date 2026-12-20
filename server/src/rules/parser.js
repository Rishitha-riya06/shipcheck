/**
 * Parses a Dockerfile string into structured build stages and instructions.
 *
 * Returns:
 * {
 *   stages: [{ image: string, name: string | null, instructions: [{ cmd, args, line }] }],
 *   globalArgs: [{ cmd, args, line }]
 * }
 */
function parseDockerfile(text) {
  // Handle empty, whitespace-only, or non-string input cleanly
  if (typeof text !== 'string' || text.trim() === '') {
    return { stages: [], globalArgs: [] };
  }

  // Normalize Windows (\r\n) and old Mac (\r) line endings to Unix (\n)
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

  const stages = [];
  const globalArgs = [];
  let currentStage = null;

  // State used while joining multi-line instructions ending with "\"
  let buffer = '';
  let startLine = null;

  for (let i = 0; i < lines.length; i++) {
    const lineNumber = i + 1;
    const trimmed = lines[i].trim();

    // Skip blank lines and comment lines (Docker ignores them even mid-continuation)
    if (trimmed === '' || trimmed.startsWith('#')) {
      continue;
    }

    // Record the line number where a new instruction begins
    if (startLine === null) {
      startLine = lineNumber;
    }

    // Check if the line continues onto the next line with a trailing backslash
    if (trimmed.endsWith('\\')) {
      const withoutBackslash = trimmed.slice(0, -1).trim();
      if (withoutBackslash !== '') {
        buffer += (buffer ? ' ' : '') + withoutBackslash;
      }
      continue;
    }

    // Final line of the instruction: append it and process the complete instruction
    buffer += (buffer ? ' ' : '') + trimmed;
    const fullInstruction = buffer.trim();
    const instructionLine = startLine;

    // Reset continuation state for the next instruction
    buffer = '';
    startLine = null;

    if (fullInstruction === '') {
      continue;
    }

    // Split on the first whitespace sequence into command and arguments
    const firstSpaceIndex = fullInstruction.search(/\s/);
    const cmd = (
      firstSpaceIndex === -1
        ? fullInstruction
        : fullInstruction.slice(0, firstSpaceIndex)
    ).toUpperCase();
    const args =
      firstSpaceIndex === -1
        ? ''
        : fullInstruction.slice(firstSpaceIndex).trim();

    // A FROM instruction starts a new build stage
    if (cmd === 'FROM') {
      // Match: FROM <image> [AS <stage-name>]
      const fromMatch = args.match(/^(\S+)(?:\s+AS\s+(\S+))?/i);
      const image = fromMatch ? fromMatch[1] : args;
      const name = fromMatch && fromMatch[2] ? fromMatch[2] : null;

      currentStage = {
        image,
        name,
        instructions: [],
      };
      stages.push(currentStage);
      continue;
    }

    // Before any FROM, only ARG is valid in Dockerfiles
    if (currentStage === null) {
      if (cmd === 'ARG') {
        globalArgs.push({ cmd, args, line: instructionLine });
      }
      continue;
    }

    currentStage.instructions.push({ cmd, args, line: instructionLine });
  }

  return { stages, globalArgs };
}

module.exports = { parseDockerfile };