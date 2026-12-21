const { parseDockerfile } = require('../src/rules/parser');
const { rules, runRules } = require('../src/rules/rules');
const { calculateScore, getStatus } = require('../src/rules/scoring');

function df(...lines) {
  return lines.join('\n');
}

function getRuleIds(dockerfileText) {
  const parsed = parseDockerfile(dockerfileText);
  return runRules(parsed).map((f) => f.ruleId);
}

describe('Dockerfile rules (R1-R10)', () => {
  test('exports all 10 rules', () => {
    expect(rules).toHaveLength(10);
  });

  test('R1: flags missing USER or root USER in final stage', () => {
    const badMissing = df('FROM node:20-alpine', 'COPY . .');
    const badRoot = df('FROM node:20-alpine', 'USER root');
    const good = df('FROM node:20-alpine', 'USER node');

    expect(getRuleIds(badMissing)).toContain('R1');
    expect(getRuleIds(badRoot)).toContain('R1');
    expect(getRuleIds(good)).not.toContain('R1');
  });

  test('R2: flags hardcoded secret-like ENV/ARG in any stage', () => {
    const bad = df('FROM node:20-alpine AS build', 'ENV API_KEY=supersecret123', 'FROM node:20-alpine');
    const good = df('FROM node:20-alpine', 'ARG API_KEY', 'ENV NODE_ENV=production');

    expect(getRuleIds(bad)).toContain('R2');
    expect(getRuleIds(good)).not.toContain('R2');
  });

  test('R2: ignores safe suffixes like _URL but still flags API_KEY', () => {
    const safeUrl = df('FROM node:20-alpine', 'ENV API_KEY_URL=https://x.com');
    const badKey = df('FROM node:20-alpine', 'ENV API_KEY=abc123');

    expect(getRuleIds(safeUrl)).not.toContain('R2');
    expect(getRuleIds(badKey)).toContain('R2');
  });

  test('R3: flags curl or wget piped to sh/bash', () => {
    const bad = df('FROM node:20-alpine', 'RUN curl -fsSL https://example.com/install.sh | sh');
    const good = df('FROM node:20-alpine', 'RUN curl -fsSL -o install.sh https://example.com/install.sh');

    expect(getRuleIds(bad)).toContain('R3');
    expect(getRuleIds(good)).not.toContain('R3');
  });

  test('R3: flags curl piped to /bin/sh', () => {
    const badFullPath = df('FROM node:20-alpine', 'RUN curl -s https://x.sh | /bin/sh');

    expect(getRuleIds(badFullPath)).toContain('R3');
  });

  test('R4: flags :latest or untagged FROM, ignores scratch and prior stages', () => {
    const bad = df('FROM ubuntu:latest');
    const badNoTag = df('FROM ubuntu');
    const good = df(
      'FROM node:20-alpine AS builder',
      'FROM builder',
      'FROM scratch'
    );

    expect(getRuleIds(bad)).toContain('R4');
    expect(getRuleIds(badNoTag)).toContain('R4');
    expect(getRuleIds(good)).not.toContain('R4');
  });

  test('R5: flags missing HEALTHCHECK in final stage', () => {
    const bad = df('FROM node:20-alpine', 'USER node');
    const good = df(
      'FROM node:20-alpine',
      'HEALTHCHECK CMD wget -qO- http://localhost:3000/health || exit 1'
    );

    expect(getRuleIds(bad)).toContain('R5');
    expect(getRuleIds(good)).not.toContain('R5');
  });

  test('R6: flags EXPOSE 22', () => {
    const bad = df('FROM node:20-alpine', 'EXPOSE 22');
    const good = df('FROM node:20-alpine', 'EXPOSE 3000');

    expect(getRuleIds(bad)).toContain('R6');
    expect(getRuleIds(good)).not.toContain('R6');
  });

  test('R7: flags ADD for regular files, allows URLs and .tar archives', () => {
    const bad = df('FROM node:20-alpine', 'ADD app.js /app/app.js');
    const goodUrl = df('FROM node:20-alpine', 'ADD https://example.com/file.txt /tmp/file.txt');
    const goodTar = df('FROM node:20-alpine', 'ADD bundle.tar.gz /app/');

    expect(getRuleIds(bad)).toContain('R7');
    expect(getRuleIds(goodUrl)).not.toContain('R7');
    expect(getRuleIds(goodTar)).not.toContain('R7');
  });

  test('R8: flags apt-get install missing --no-install-recommends or list cleanup', () => {
    const bad = df('FROM debian:12-slim', 'RUN apt-get update && apt-get install -y curl');
    const good = df(
      'FROM debian:12-slim',
      'RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*'
    );

    expect(getRuleIds(bad)).toContain('R8');
    expect(getRuleIds(good)).not.toContain('R8');
  });

  test('R9: flags COPY . . before dependency install', () => {
    const bad = df('FROM node:20-alpine', 'COPY . .', 'RUN npm install');
    const good = df(
      'FROM node:20-alpine',
      'COPY package*.json ./',
      'RUN npm ci',
      'COPY . .'
    );

    expect(getRuleIds(bad)).toContain('R9');
    expect(getRuleIds(good)).not.toContain('R9');
  });

  test('R10: flags full-size base image in final stage, allows slim/alpine', () => {
    const bad = df('FROM node:20');
    const goodSlim = df('FROM python:3.12-slim');
    const goodAlpine = df('FROM node:20-alpine');

    expect(getRuleIds(bad)).toContain('R10');
    expect(getRuleIds(goodSlim)).not.toContain('R10');
    expect(getRuleIds(goodAlpine)).not.toContain('R10');
  });
});

describe('scoring', () => {
  test('calculates score from findings and clamps at 0', () => {
    expect(calculateScore([])).toBe(100);
    expect(
      calculateScore([{ severity: 'High' }, { severity: 'Medium' }, { severity: 'Low' }])
    ).toBe(66);
    expect(
      calculateScore([
        { severity: 'High' },
        { severity: 'High' },
        { severity: 'High' },
        { severity: 'High' },
        { severity: 'High' },
        { severity: 'High' },
      ])
    ).toBe(0);
  });

  test('maps score thresholds to status labels', () => {
    expect(getStatus(100)).toBe('Ready');
    expect(getStatus(85)).toBe('Ready');
    expect(getStatus(84)).toBe('Needs work');
    expect(getStatus(60)).toBe('Needs work');
    expect(getStatus(59)).toBe('Fix before shipping');
    expect(getStatus(0)).toBe('Fix before shipping');
  });
});