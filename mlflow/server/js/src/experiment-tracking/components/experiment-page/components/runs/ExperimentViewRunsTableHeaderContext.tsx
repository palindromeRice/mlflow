import React, { useCallback, useMemo } from 'react';
import type { Column, ColumnApi } from '@ag-grid-community/core';
import { RUNS_VISIBILITY_MODE } from '../../models/ExperimentPageUIState';

// Fits an absolute timestamp next to the run status icon
const ABSOLUTE_TIME_COLUMN_WIDTH = 240;

/**
 * Keeps a column wide enough for absolute timestamps, also when the columns are reset or a saved
 * layout is applied. Returns a function that gives the column its previous width back.
 */
const keepWideEnoughForAbsoluteTime = (column: Column, columnApi: ColumnApi) => {
  let previousWidth: number | undefined;
  const widen = () => {
    const width = column.getActualWidth();
    if (width < ABSOLUTE_TIME_COLUMN_WIDTH) {
      previousWidth = width;
      columnApi.setColumnWidth(column, ABSOLUTE_TIME_COLUMN_WIDTH);
    }
  };
  widen();
  column.addEventListener('widthChanged', widen);

  return () => {
    column.removeEventListener('widthChanged', widen);
    // Any other width was chosen by the user in the meantime
    if (previousWidth && column.getActualWidth() === ABSOLUTE_TIME_COLUMN_WIDTH) {
      columnApi.setColumnWidth(column, previousWidth);
    }
  };
};

const ExperimentViewRunsTableHeaderContext = React.createContext({
  runsHiddenMode: RUNS_VISIBILITY_MODE.FIRST_10_RUNS,
  useGroupedValuesInCharts: true,
  usingCustomVisibility: false,
  allRunsHidden: false,
  displayAbsoluteTime: false,
  toggleAbsoluteTime: (_column?: Column, _columnApi?: ColumnApi): void => undefined,
});

/**
 * A tiny context that passes the current runs hidden mode to the header cell renderer.
 *
 * This is needed because ag-grid context is unreliable and does not always update when the
 * runs hidden mode changes. The solution below is way more performant than recreating column definitions
 * based on a new value.
 */
export const ExperimentViewRunsTableHeaderContextProvider = ({
  children,
  runsHiddenMode,
  useGroupedValuesInCharts,
  usingCustomVisibility,
  allRunsHidden,
}: {
  children: React.ReactNode;
  runsHiddenMode: RUNS_VISIBILITY_MODE;
  useGroupedValuesInCharts?: boolean;
  /**
   * Whether the user is using custom visibility settings (at least one row is configured manually)
   */
  usingCustomVisibility?: boolean;
  /**
   * Whether all runs are hidden
   */
  allRunsHidden?: boolean;
}) => {
  const [displayAbsoluteTime, setDisplayAbsoluteTime] = React.useState(false);
  // Stored here because ag-grid recreates header cells, for example when the sort order changes
  const restoreColumnWidth = React.useRef<() => void>();

  const toggleAbsoluteTime = useCallback(
    (column?: Column, columnApi?: ColumnApi) => {
      if (displayAbsoluteTime) {
        restoreColumnWidth.current?.();
      } else if (column && columnApi) {
        restoreColumnWidth.current = keepWideEnoughForAbsoluteTime(column, columnApi);
      }
      setDisplayAbsoluteTime(!displayAbsoluteTime);
    },
    [displayAbsoluteTime],
  );

  const contextValue = useMemo(
    () => ({
      runsHiddenMode,
      useGroupedValuesInCharts: useGroupedValuesInCharts ?? true,
      usingCustomVisibility: usingCustomVisibility ?? false,
      allRunsHidden: allRunsHidden ?? false,
      displayAbsoluteTime,
      toggleAbsoluteTime,
    }),
    [
      runsHiddenMode,
      useGroupedValuesInCharts,
      usingCustomVisibility,
      allRunsHidden,
      displayAbsoluteTime,
      toggleAbsoluteTime,
    ],
  );
  return (
    <ExperimentViewRunsTableHeaderContext.Provider value={contextValue}>
      {children}
    </ExperimentViewRunsTableHeaderContext.Provider>
  );
};

export const useExperimentViewRunsTableHeaderContext = () => React.useContext(ExperimentViewRunsTableHeaderContext);
