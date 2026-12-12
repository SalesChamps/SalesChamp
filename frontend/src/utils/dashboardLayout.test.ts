import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCornerResize,
  buildDefaultDockedLayout,
  getWidgetColumn,
  moveWidgetToSideColumn,
  sanitizePersistedLayout,
  toggleWidgetCollapsed,
} from './dashboardLayout.ts';

test('buildDefaultDockedLayout places calendar+analytics on left and inbox+skills+routines on right', () => {
  const layout = buildDefaultDockedLayout(1240, 840);
  assert.deepEqual(layout.leftIds, ['calendar', 'analytics']);
  assert.deepEqual(layout.rightIds, ['inbox', 'skills', 'routines']);
  assert.equal(getWidgetColumn(layout, 'workflow'), 'center');
});

test('moveWidgetToSideColumn moves side sections strictly between left and right columns without duplicates', () => {
  const initial = buildDefaultDockedLayout(1240, 840);

  // Move inbox from right to top of left column
  const movedToLeft = moveWidgetToSideColumn(initial, 'inbox', 'left', 0);
  assert.deepEqual(movedToLeft.leftIds, ['inbox', 'calendar', 'analytics']);
  assert.deepEqual(movedToLeft.rightIds, ['skills', 'routines']);

  // Reorder analytics above calendar inside left column
  const reordered = moveWidgetToSideColumn(movedToLeft, 'analytics', 'left', 1);
  assert.deepEqual(reordered.leftIds, ['inbox', 'analytics', 'calendar']);
  assert.deepEqual(reordered.rightIds, ['skills', 'routines']);

  // Center workflow cannot be moved to a side column
  const unchanged = moveWidgetToSideColumn(reordered, 'workflow', 'left', 0);
  assert.deepEqual(unchanged.leftIds, reordered.leftIds);
  assert.deepEqual(unchanged.rightIds, reordered.rightIds);
});

test('toggleWidgetCollapsed preserves stored expanded height for clean shift-up and shift-down reflow', () => {
  const initial = buildDefaultDockedLayout(1240, 840);
  const originalCalHeight = initial.heights.calendar;

  const collapsed = toggleWidgetCollapsed(initial, 'calendar');
  assert.equal(collapsed.collapsed.calendar, true);
  assert.equal(collapsed.heights.calendar, originalCalHeight);

  const reopened = toggleWidgetCollapsed(collapsed, 'calendar');
  assert.equal(reopened.collapsed.calendar, false);
  assert.equal(reopened.heights.calendar, originalCalHeight);
});

test('applyCornerResize resizes section height and side column width within safe bounds', () => {
  const initial = buildDefaultDockedLayout(1280, 840);
  const resized = applyCornerResize(initial, 'calendar', 'left', 'se', 50, 70, 1280);
  assert.equal(resized.heights.calendar, initial.heights.calendar + 70);
  assert.equal(resized.leftColW, initial.leftColW + 50);

  // Clamps to minimum height when shrunk aggressively
  const clamped = applyCornerResize(initial, 'calendar', 'left', 'se', -500, -500, 1280);
  assert.equal(clamped.heights.calendar, 210);
  assert.equal(clamped.leftColW, 240);
});

test('sanitizePersistedLayout prevents missing or duplicate widgets and ignores center widget in side arrays', () => {
  const fallback = buildDefaultDockedLayout(1240, 840);
  const cleaned = sanitizePersistedLayout(
    {
      leftIds: ['calendar', 'workflow', 'calendar'],
      rightIds: ['inbox'],
    },
    fallback
  );
  assert.equal(cleaned.leftIds.includes('workflow'), false);
  assert.equal(cleaned.rightIds.includes('workflow'), false);
  const allSide = [...cleaned.leftIds, ...cleaned.rightIds].sort();
  assert.deepEqual(allSide, ['analytics', 'calendar', 'inbox', 'routines', 'skills']);
});
