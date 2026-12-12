export type DashboardWidgetId =
  | 'calendar'
  | 'analytics'
  | 'workflow'
  | 'inbox'
  | 'skills'
  | 'routines';

export type SideColumnId = 'left' | 'right';
export type DockColumnId = SideColumnId | 'center';
export type ResizeCorner = 'nw' | 'ne' | 'sw' | 'se';

export interface DockedDashboardLayout {
  leftIds: DashboardWidgetId[];
  rightIds: DashboardWidgetId[];
  leftColW: number;
  rightColW: number;
  heights: Record<DashboardWidgetId, number>;
  collapsed: Record<DashboardWidgetId, boolean>;
}

export const SIDE_WIDGET_IDS: readonly DashboardWidgetId[] = [
  'calendar',
  'analytics',
  'inbox',
  'skills',
  'routines',
];

export const COLLAPSED_HEADER_HEIGHT = 40;
export const COLUMN_GAP = 10;
export const LEFT_COL_MIN_W = 240;
export const LEFT_COL_MAX_W = 440;
export const RIGHT_COL_MIN_W = 260;
export const RIGHT_COL_MAX_W = 460;
export const CENTER_COL_MIN_W = 340;

export const WIDGET_MIN_HEIGHTS: Record<DashboardWidgetId, number> = {
  calendar: 210,
  analytics: 210,
  workflow: 380,
  inbox: 210,
  skills: 220,
  routines: 170,
};

export function isSideWidget(id: DashboardWidgetId): boolean {
  return id !== 'workflow';
}

export function buildDefaultDockedLayout(
  containerW: number,
  containerH: number
): DockedDashboardLayout {
  const safeW = Math.max(960, Math.round(containerW));
  const safeH = Math.max(760, Math.round(containerH));
  const pad = COLUMN_GAP;
  const innerW = safeW - pad * 4;
  const innerH = safeH - pad * 2;

  const leftColW = Math.max(268, Math.min(312, Math.round(innerW * 0.235)));
  const rightColW = Math.max(308, Math.min(350, Math.round(innerW * 0.28)));

  const calH = Math.max(300, Math.round((innerH - pad) * 0.49));
  const analyticsH = Math.max(260, innerH - pad - calH);

  const inboxH = Math.max(240, Math.round((innerH - pad * 2) * 0.34));
  const skillsH = Math.max(255, Math.round((innerH - pad * 2) * 0.36));
  const routinesH = Math.max(195, innerH - pad * 2 - inboxH - skillsH);

  return {
    leftIds: ['calendar', 'analytics'],
    rightIds: ['inbox', 'skills', 'routines'],
    leftColW,
    rightColW,
    heights: {
      calendar: calH,
      analytics: analyticsH,
      workflow: innerH,
      inbox: inboxH,
      skills: skillsH,
      routines: routinesH,
    },
    collapsed: {
      calendar: false,
      analytics: false,
      workflow: false,
      inbox: false,
      skills: false,
      routines: false,
    },
  };
}

/**
 * Moves a side-column dashboard widget strictly into either the Left or Right column
 * at the requested insertion index. Center ('workflow') cannot be moved out of center,
 * and no widget can ever be placed outside the left/right columns.
 */
export function moveWidgetToSideColumn(
  layout: DockedDashboardLayout,
  widgetId: DashboardWidgetId,
  targetColumn: SideColumnId,
  targetIndex?: number
): DockedDashboardLayout {
  if (!isSideWidget(widgetId)) return layout;

  const nextLeft = layout.leftIds.filter((id) => id !== widgetId);
  const nextRight = layout.rightIds.filter((id) => id !== widgetId);

  const targetList = targetColumn === 'left' ? nextLeft : nextRight;
  const clampedIndex =
    typeof targetIndex === 'number'
      ? Math.max(0, Math.min(targetList.length, targetIndex))
      : targetList.length;

  targetList.splice(clampedIndex, 0, widgetId);

  return {
    ...layout,
    leftIds: nextLeft,
    rightIds: nextRight,
  };
}

export function toggleWidgetCollapsed(
  layout: DockedDashboardLayout,
  widgetId: DashboardWidgetId
): DockedDashboardLayout {
  return {
    ...layout,
    collapsed: {
      ...layout.collapsed,
      [widgetId]: !layout.collapsed[widgetId],
    },
  };
}

export function getWidgetColumn(
  layout: DockedDashboardLayout,
  widgetId: DashboardWidgetId
): DockColumnId {
  if (widgetId === 'workflow') return 'center';
  return layout.leftIds.includes(widgetId) ? 'left' : 'right';
}

export function applyCornerResize(
  orig: DockedDashboardLayout,
  widgetId: DashboardWidgetId,
  column: DockColumnId,
  corner: ResizeCorner,
  dx: number,
  dy: number,
  containerW: number
): DockedDashboardLayout {
  const safeContainerW = Math.max(960, containerW);
  const minH = WIDGET_MIN_HEIGHTS[widgetId];
  const heightSign = corner === 'se' || corner === 'sw' ? 1 : -1;
  const nextHeight = Math.max(minH, Math.round(orig.heights[widgetId] + dy * heightSign));

  let nextLeftColW = orig.leftColW;
  let nextRightColW = orig.rightColW;

  const maxSideSpace = Math.max(
    LEFT_COL_MIN_W + RIGHT_COL_MIN_W,
    safeContainerW - COLUMN_GAP * 4 - CENTER_COL_MIN_W
  );

  if (column === 'left') {
    const widthDelta = corner === 'se' || corner === 'ne' ? dx : -dx;
    const maxLeft = Math.min(LEFT_COL_MAX_W, maxSideSpace - orig.rightColW);
    nextLeftColW = Math.max(LEFT_COL_MIN_W, Math.min(maxLeft, Math.round(orig.leftColW + widthDelta)));
  } else if (column === 'right') {
    const widthDelta = corner === 'sw' || corner === 'nw' ? -dx : dx;
    const maxRight = Math.min(RIGHT_COL_MAX_W, maxSideSpace - orig.leftColW);
    nextRightColW = Math.max(
      RIGHT_COL_MIN_W,
      Math.min(maxRight, Math.round(orig.rightColW + widthDelta))
    );
  } else {
    // Center workflow widget: dragging left corners adjusts leftColW, right corners adjusts rightColW
    if (corner === 'sw' || corner === 'nw') {
      const maxLeft = Math.min(LEFT_COL_MAX_W, maxSideSpace - orig.rightColW);
      nextLeftColW = Math.max(LEFT_COL_MIN_W, Math.min(maxLeft, Math.round(orig.leftColW + dx)));
    } else {
      const maxRight = Math.min(RIGHT_COL_MAX_W, maxSideSpace - orig.leftColW);
      nextRightColW = Math.max(
        RIGHT_COL_MIN_W,
        Math.min(maxRight, Math.round(orig.rightColW - dx))
      );
    }
  }

  return {
    ...orig,
    leftColW: nextLeftColW,
    rightColW: nextRightColW,
    heights: {
      ...orig.heights,
      [widgetId]: nextHeight,
    },
  };
}

export function sanitizePersistedLayout(
  raw: unknown,
  fallback: DockedDashboardLayout
): DockedDashboardLayout {
  if (!raw || typeof raw !== 'object') return fallback;
  const parsed = raw as Partial<DockedDashboardLayout>;

  const validSideSet = new Set<DashboardWidgetId>(SIDE_WIDGET_IDS);
  const seen = new Set<DashboardWidgetId>();

  const cleanList = (list: unknown): DashboardWidgetId[] => {
    if (!Array.isArray(list)) return [];
    const result: DashboardWidgetId[] = [];
    for (const item of list) {
      if (typeof item === 'string' && validSideSet.has(item as DashboardWidgetId)) {
        const id = item as DashboardWidgetId;
        if (!seen.has(id)) {
          seen.add(id);
          result.push(id);
        }
      }
    }
    return result;
  };

  const leftIds = cleanList(parsed.leftIds);
  const rightIds = cleanList(parsed.rightIds);

  // Ensure every side widget exists in either left or right column
  for (const id of SIDE_WIDGET_IDS) {
    if (!seen.has(id)) {
      if (fallback.leftIds.includes(id)) leftIds.push(id);
      else rightIds.push(id);
    }
  }

  const heights: Record<DashboardWidgetId, number> = { ...fallback.heights };
  if (parsed.heights && typeof parsed.heights === 'object') {
    for (const id of Object.keys(fallback.heights) as DashboardWidgetId[]) {
      const val = (parsed.heights as Record<string, unknown>)[id];
      if (typeof val === 'number' && Number.isFinite(val)) {
        heights[id] = Math.max(WIDGET_MIN_HEIGHTS[id], Math.round(val));
      }
    }
  }

  const collapsed: Record<DashboardWidgetId, boolean> = { ...fallback.collapsed };
  if (parsed.collapsed && typeof parsed.collapsed === 'object') {
    for (const id of Object.keys(fallback.collapsed) as DashboardWidgetId[]) {
      const val = (parsed.collapsed as Record<string, unknown>)[id];
      if (typeof val === 'boolean') collapsed[id] = val;
    }
  }

  const leftColW =
    typeof parsed.leftColW === 'number' && Number.isFinite(parsed.leftColW)
      ? Math.max(LEFT_COL_MIN_W, Math.min(LEFT_COL_MAX_W, Math.round(parsed.leftColW)))
      : fallback.leftColW;

  const rightColW =
    typeof parsed.rightColW === 'number' && Number.isFinite(parsed.rightColW)
      ? Math.max(RIGHT_COL_MIN_W, Math.min(RIGHT_COL_MAX_W, Math.round(parsed.rightColW)))
      : fallback.rightColW;

  return {
    leftIds,
    rightIds,
    leftColW,
    rightColW,
    heights,
    collapsed,
  };
}
