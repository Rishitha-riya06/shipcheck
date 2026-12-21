/**
 * Helper to build a finding object in the exact shape the Scan model expects.
 */
function makeFinding(rule, line, explanation, fix) {
  return {
    ruleId: rule.id,
    severity: rule.severity,
    line: line || 1,
    title: rule.title,
    explanation,
    fix,
  };
}

/**
 * Splits a Docker image reference like "node:20-alpine" or "ghcr.io/org/app:1.0"
 * into its image name (repo) and optional tag.
 */
function splitImageRef(image) {
  const cleaned = (image || '').trim();
  const lastSlash = cleaned.lastIndexOf('/');
  const lastColon = cleaned.lastIndexOf(':');

  // A colon only starts a tag if it comes after the last "/" (so registry ports like localhost:5000/app still work)
  if (lastColon > lastSlash) {
    return {
      repo: cleaned.slice(0, lastColon),
      tag: cleaned.slice(lastColon + 1),
    };
  }
  return { repo: cleaned, tag: null };
}

/**
 * Parses KEY=value pairs (or "KEY value") from an ENV or ARG instruction.
 */
function extractEnvPairs(cmd, args) {
  const text = (args || '').trim();
  if (!text) return [];

  // ENV KEY=val or ARG KEY=val (can also have multiple KEY=val pairs on one line)
  if (text.includes('=')) {
    const pairs = [];
    const regex = /([A-Za-z_][A-Za-z0-9_]*)=("[^"]*"|'[^']*'|\S*)/g;
    let match;
    while ((match = regex.exec(text)) !== null) {
      const name = match[1];
      const rawVal = match[2].replace(/^["']|["']$/g, '').trim();
      pairs.push({ name, value: rawVal });
    }
    return pairs;
  }

  // Legacy Docker syntax: ENV KEY value
  if (cmd === 'ENV') {
    const spaceIdx = text.search(/\s/);
    if (spaceIdx === -1) return [{ name: text, value: '' }];
    return [
      {
        name: text.slice(0, spaceIdx),
        value: text.slice(spaceIdx).trim(),
      },
    ];
  }

  // ARG KEY (declared with no default value)
  return [{ name: text, value: '' }];
}

const SECRET_NAME_REGEX = /(PASSWORD|SECRET|TOKEN|API_KEY|KEY)/i;
// Suffixes that indicate a reference rather than a secret value, e.g. API_KEY_URL
const SECRET_NAME_SAFE_SUFFIXES = ['_URL', '_HOST', '_PATH', '_NAME', '_ENDPOINT'];
const CURL_WGET_PIPE_REGEX = /\b(curl|wget)\b[^|;&]*\|\s*(sudo\s+)?(?:\S*\/)?(sh|bash)\b/i;
const FULL_SIZE_IMAGES = ['node', 'python', 'openjdk', 'ruby', 'golang'];
const DEP_INSTALL_REGEX = /\b(npm\s+(install|ci)|pip3?\s+install|yarn(\s+install)?)\b/i;

const rules = [
  {
    id: 'R1',
    severity: 'High',
    title: 'Final stage runs as root user',
    check(parsed) {
      if (!parsed.stages || parsed.stages.length === 0) return [];
      const finalStage = parsed.stages[parsed.stages.length - 1];
      const userInstructions = finalStage.instructions.filter((i) => i.cmd === 'USER');

      if (userInstructions.length === 0) {
        return [
          makeFinding(
            this,
            finalStage.line || 1,
            'No USER instruction is set in the final stage, so the container runs as root by default. If an attacker compromises your app, they get full admin control inside the container.',
            'Create a non-root user and switch to it in the final stage, for example: USER node (or RUN adduser -D appuser && USER appuser).'
          ),
        ];
      }

      const lastUser = userInstructions[userInstructions.length - 1];
      const userName = lastUser.args.split(':')[0].trim().toLowerCase();

      if (userName === 'root' || userName === '0') {
        return [
          makeFinding(
            this,
            lastUser.line,
            'The last USER instruction in the final stage sets the container to run as root (or UID 0), which gives the running app unnecessary admin privileges.',
            'Switch to a non-root user (such as USER appuser or USER 1001) after installing dependencies.'
          ),
        ];
      }

      return [];
    },
  },
  {
    id: 'R2',
    severity: 'High',
    title: 'Hardcoded secret-like value in ENV or ARG',
    check(parsed) {
      const findings = [];
      const allInstructions = [...(parsed.globalArgs || [])];

      for (const stage of parsed.stages || []) {
        allInstructions.push(...stage.instructions);
      }

      for (const inst of allInstructions) {
        if (inst.cmd !== 'ENV' && inst.cmd !== 'ARG') continue;

        const pairs = extractEnvPairs(inst.cmd, inst.args);
        for (const pair of pairs) {
          const upperName = pair.name.toUpperCase();
          const hasSafeSuffix = SECRET_NAME_SAFE_SUFFIXES.some((suffix) =>
            upperName.endsWith(suffix)
          );

          if (SECRET_NAME_REGEX.test(pair.name) && pair.value !== '' && !hasSafeSuffix) {
            findings.push(
              makeFinding(
                this,
                inst.line,
                `${inst.cmd} sets "${pair.name}" to a hardcoded value. Anyone with access to the Dockerfile, image history, or build logs can read it.`,
                `Remove the hardcoded value from ${inst.cmd} and pass secrets at runtime (for example with docker run -e or a secret manager) instead.`
              )
            );
          }
        }
      }

      return findings;
    },
  },
  {
    id: 'R3',
    severity: 'High',
    title: 'Downloads and executes a remote script via pipe',
    check(parsed) {
      const findings = [];

      for (const stage of parsed.stages || []) {
        for (const inst of stage.instructions) {
          if (inst.cmd !== 'RUN') continue;
          if (CURL_WGET_PIPE_REGEX.test(inst.args)) {
            findings.push(
              makeFinding(
                this,
                inst.line,
                'Piping curl or wget directly into sh/bash runs remote code immediately without verifying what it contains or whether the download succeeded cleanly.',
                'Download the file first, verify its checksum or signature, and only then execute it (or install from a trusted package manager).'
              )
            );
          }
        }
      }

      return findings;
    },
  },
  {
    id: 'R4',
    severity: 'Medium',
    title: 'Base image uses :latest or no tag',
    check(parsed) {
      const findings = [];
      const previousStageNames = new Set();

      for (const stage of parsed.stages || []) {
        const rawImage = (stage.image || '').trim();
        const lowerImage = rawImage.toLowerCase();

        // Skip "scratch" and references to earlier named build stages
        if (lowerImage !== 'scratch' && !previousStageNames.has(lowerImage)) {
          const { tag } = splitImageRef(rawImage);
          const hasDigest = rawImage.includes('@sha256:');

          if (!hasDigest && (!tag || tag.toLowerCase() === 'latest')) {
            findings.push(
              makeFinding(
                this,
                stage.line || 1,
                `The base image "${rawImage}" does not pin a specific version tag. Future builds may silently pull a different image and break your app.`,
                'Pin an explicit version tag (for example node:20.18-alpine or python:3.12-slim) instead of omitting the tag or using :latest.'
              )
            );
          }
        }

        if (stage.name) {
          previousStageNames.add(stage.name.toLowerCase());
        }
      }

      return findings;
    },
  },
  {
    id: 'R5',
    severity: 'Medium',
    title: 'No HEALTHCHECK in final stage',
    check(parsed) {
      if (!parsed.stages || parsed.stages.length === 0) return [];
      const finalStage = parsed.stages[parsed.stages.length - 1];
      const hasHealthcheck = finalStage.instructions.some((i) => i.cmd === 'HEALTHCHECK');

      if (!hasHealthcheck) {
        return [
          makeFinding(
            this,
            finalStage.line || 1,
            'No HEALTHCHECK instruction is defined in the final stage. Docker will not know if your app is frozen or failing inside a running container.',
            'Add a HEALTHCHECK instruction that checks your app (for example: HEALTHCHECK CMD curl -f http://localhost:3000/health || exit 1).'
          ),
        ];
      }

      return [];
    },
  },
  {
    id: 'R6',
    severity: 'Medium',
    title: 'Exposes SSH port 22',
    check(parsed) {
      const findings = [];

      for (const stage of parsed.stages || []) {
        for (const inst of stage.instructions) {
          if (inst.cmd !== 'EXPOSE') continue;
          const tokens = inst.args.split(/\s+/);
          const exposes22 = tokens.some((t) => {
            const port = t.split('/')[0];
            return port === '22';
          });

          if (exposes22) {
            findings.push(
              makeFinding(
                this,
                inst.line,
                'Exposing port 22 (SSH) increases attack surface. Containers are meant to be inspected with docker exec rather than SSH.',
                'Remove EXPOSE 22 and use docker exec or container logs for debugging.'
              )
            );
          }
        }
      }

      return findings;
    },
  },
  {
    id: 'R7',
    severity: 'Low',
    title: 'ADD used where COPY is sufficient',
    check(parsed) {
      const findings = [];

      for (const stage of parsed.stages || []) {
        for (const inst of stage.instructions) {
          if (inst.cmd !== 'ADD') continue;
          const args = inst.args.trim();
          const isUrl = /^https?:\/\//i.test(args);
          const isTar = /\.tar(\.gz|\.bz2|\.xz|\.zst)?(\s|$)/i.test(args);

          if (!isUrl && !isTar) {
            findings.push(
              makeFinding(
                this,
                inst.line,
                'ADD has extra hidden behaviors (like auto-extracting archives and fetching URLs), which makes builds less predictable than COPY.',
                'Use COPY instead of ADD when simply copying local files into the image.'
              )
            );
          }
        }
      }

      return findings;
    },
  },
  {
    id: 'R8',
    severity: 'Low',
    title: 'apt-get install missing --no-install-recommends or list cleanup',
    check(parsed) {
      const findings = [];

      for (const stage of parsed.stages || []) {
        for (const inst of stage.instructions) {
          if (inst.cmd !== 'RUN') continue;
          if (!/apt-get\s+install/i.test(inst.args)) continue;

          const hasNoRecommends = /--no-install-recommends/i.test(inst.args);
          const cleansLists = /rm\s+-rf\s+\/var\/lib\/apt\/lists/i.test(inst.args);

          if (!hasNoRecommends || !cleansLists) {
            findings.push(
              makeFinding(
                this,
                inst.line,
                'Running apt-get install without --no-install-recommends or without deleting /var/lib/apt/lists in the same RUN layer bloats the final image size.',
                'Add --no-install-recommends to apt-get install and end the same RUN command with && rm -rf /var/lib/apt/lists/*.'
              )
            );
          }
        }
      }

      return findings;
    },
  },
  {
    id: 'R9',
    severity: 'Low',
    title: 'COPY . . appears before dependency install',
    check(parsed) {
      const findings = [];

      for (const stage of parsed.stages || []) {
        let firstCopyAllLine = null;

        for (const inst of stage.instructions) {
          if (inst.cmd === 'COPY' && /^\.\s+\.(\s|$)/.test(inst.args.trim())) {
            if (firstCopyAllLine === null) {
              firstCopyAllLine = inst.line;
            }
          } else if (
            firstCopyAllLine !== null &&
            inst.cmd === 'RUN' &&
            DEP_INSTALL_REGEX.test(inst.args)
          ) {
            findings.push(
              makeFinding(
                this,
                firstCopyAllLine,
                'Copying the entire project before installing dependencies breaks Docker layer caching. Every small code change forces a full reinstall of packages.',
                'Copy only dependency manifest files first (e.g. package*.json or requirements.txt), run the install command, and then run COPY . ..'
              )
            );
            break; // Report once per stage
          }
        }
      }

      return findings;
    },
  },
  {
    id: 'R10',
    severity: 'Low',
    title: 'Full-size base image used in final stage',
    check(parsed) {
      if (!parsed.stages || parsed.stages.length === 0) return [];
      const finalStage = parsed.stages[parsed.stages.length - 1];
      const { repo, tag } = splitImageRef(finalStage.image);

      // Extract the short image name (e.g. "library/node" -> "node")
      const imageName = repo.split('/').pop().toLowerCase();
      const lowerTag = (tag || '').toLowerCase();

      if (
        FULL_SIZE_IMAGES.includes(imageName) &&
        !lowerTag.includes('slim') &&
        !lowerTag.includes('alpine')
      ) {
        return [
          makeFinding(
            this,
            finalStage.line || 1,
            `The final stage uses the full-size "${imageName}" base image, which contains extra build tools and packages that increase image size and attack surface.`,
            `Use a smaller variant such as ${imageName}:<version>-slim or ${imageName}:<version>-alpine for the final stage.`
          ),
        ];
      }

      return [];
    },
  },
];

/**
 * Runs every rule against a parsed Dockerfile and returns a flat list of findings.
 */
function runRules(parsed) {
  const findings = [];
  for (const rule of rules) {
    findings.push(...rule.check(parsed));
  }
  return findings;
}

module.exports = { rules, runRules };