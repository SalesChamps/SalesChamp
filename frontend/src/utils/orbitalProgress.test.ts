import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_ACTIVE_RUN, INITIAL_WORKFLOW_NODES } from '../data/seedData.ts';
import { computeOrbitalTimelineState, RING_START_ANGLE } from './orbitalProgress.ts';

test('paused_for_review state renders completed steps plus partially filled current task and lighter sub-agent segments', () => {
  const state = computeOrbitalTimelineState(INITIAL_ACTIVE_RUN, INITIAL_WORKFLOW_NODES, 0, true);
  assert.equal(state.completedSteps, 4);
  assert.equal(state.totalSteps, 8);
  assert.ok(state.currentTaskFillFraction > 0.5 && state.currentTaskFillFraction < 0.8);
  assert.ok(state.overallPercent >= 55 && state.overallPercent <= 60);
  assert.equal(state.subAgentSegments.length, 8);
  assert.equal(state.subAgentSegments[0].status, 'completed');
  assert.equal(state.subAgentSegments[4].status, 'active');
  assert.equal(state.subAgentSegments[5].status, 'pending');
});

test('running state smoothly fills the current task over elapsed step time', () => {
  const runningRun = {
    ...INITIAL_ACTIVE_RUN,
    status: 'running' as const,
  };

  const early = computeOrbitalTimelineState(runningRun, INITIAL_WORKFLOW_NODES, 120, true, 1450);
  const mid = computeOrbitalTimelineState(runningRun, INITIAL_WORKFLOW_NODES, 725, true, 1450);
  const late = computeOrbitalTimelineState(runningRun, INITIAL_WORKFLOW_NODES, 1380, true, 1450);

  assert.ok(early.currentTaskFillFraction < mid.currentTaskFillFraction);
  assert.ok(mid.currentTaskFillFraction < late.currentTaskFillFraction);
  assert.ok(early.activeFillEndAngle < late.activeFillEndAngle);
  assert.ok(late.activeFillEndAngle <= late.activeSliceEndAngle);
});

test('completed state fills both primary ring and all sub-agent segments to 100%', () => {
  const doneRun = {
    ...INITIAL_ACTIVE_RUN,
    status: 'completed' as const,
    steps: INITIAL_ACTIVE_RUN.steps.map((s) => ({ ...s, status: 'completed' as const })),
  };

  const state = computeOrbitalTimelineState(doneRun, INITIAL_WORKFLOW_NODES, 0, false);
  assert.equal(state.overallPercent, 100);
  assert.equal(state.currentTaskFillFraction, 1);
  assert.ok(Math.abs(state.activeFillEndAngle - (RING_START_ANGLE + Math.PI * 2)) < 0.001);
  assert.ok(state.subAgentSegments.every((seg) => seg.status === 'completed' && seg.fillFraction === 1));
});
