import { describe, expect, jest, test } from '@jest/globals';
import { DesignSystemProvider } from '@databricks/design-system';
import { IntlProvider } from 'react-intl';
import { render, screen } from '../../../../../../common/utils/TestUtils.react18';
import userEvent from '@testing-library/user-event';
import { ATTRIBUTE_COLUMN_SORT_KEY } from '../../../../../constants';
import { RUNS_VISIBILITY_MODE } from '../../../models/ExperimentPageUIState';
import { ExperimentViewRunsTableHeaderContextProvider } from '../ExperimentViewRunsTableHeaderContext';
import { ClientSideRowModelModule } from '@ag-grid-community/client-side-row-model';
import { Grid } from '@ag-grid-community/core';
import type { Column, ColumnApi, GridOptions } from '@ag-grid-community/core';
import type { ColumnHeaderCellProps } from './ColumnHeaderCell';
import { ColumnHeaderCell } from './ColumnHeaderCell';
import { DateCellRenderer } from './DateCellRenderer';

const mockUpdateSearchFacets = jest.fn();

jest.mock('../../../hooks/useExperimentPageSearchFacets', () => ({
  useUpdateExperimentPageSearchFacets: () => mockUpdateSearchFacets,
}));

const startTime = Date.UTC(2024, 0, 1, 12, 0, 0);
const value = {
  startTime,
  referenceTime: new Date(startTime + 60_000),
  runStatus: 'FINISHED',
  experimentId: '0',
  runUuid: 'run',
  isParent: false,
  hasExpander: false,
  belongsToGroup: false,
  level: 0,
};

const createTable = (headerProps: Partial<ColumnHeaderCellProps> = {}, headerKey?: string) => (
  <IntlProvider locale="en" timeZone="UTC">
    <DesignSystemProvider>
      <ExperimentViewRunsTableHeaderContextProvider runsHiddenMode={RUNS_VISIBILITY_MODE.FIRST_10_RUNS}>
        <ColumnHeaderCell
          key={headerKey}
          enableSorting
          canonicalSortKey={ATTRIBUTE_COLUMN_SORT_KEY.DATE}
          displayName="Created"
          context={{ orderByKey: ATTRIBUTE_COLUMN_SORT_KEY.DATE, orderByAsc: false }}
          {...headerProps}
        />
        <DateCellRenderer value={value} />
        <DateCellRenderer value={{ ...value, startTime: startTime + 1_000 }} />
      </ExperimentViewRunsTableHeaderContextProvider>
    </DesignSystemProvider>
  </IntlProvider>
);

const renderTable = (headerProps: Partial<ColumnHeaderCellProps> = {}) => render(createTable(headerProps));

describe('run timestamp display', () => {
  test('toggles every date cell between relative and absolute timestamps', async () => {
    renderTable();
    expect(screen.getByText('1 minute ago')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show absolute timestamps' })).toHaveAttribute('aria-pressed', 'false');
    mockUpdateSearchFacets.mockClear();
    await userEvent.click(screen.getByRole('button', { name: 'Show absolute timestamps' }));
    expect(screen.getByText('01/01/2024, 12:00:00 PM')).toBeInTheDocument();
    expect(screen.getByText('01/01/2024, 12:00:01 PM')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show relative timestamps' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Show relative timestamps' }));
    expect(screen.getByText('1 minute ago')).toBeInTheDocument();
    expect(screen.queryByText('01/01/2024, 12:00:00 PM')).not.toBeInTheDocument();
    expect(mockUpdateSearchFacets).not.toHaveBeenCalled();
  });

  test('keeps the absolute timestamp in the tooltip by default', () => {
    renderTable();
    expect(screen.getByText('1 minute ago').closest('span')).toHaveAttribute('title', '01/01/2024, 12:00:00 PM');
  });

  test('does not offer timestamp formatting for other column headers', () => {
    renderTable({ canonicalSortKey: ATTRIBUTE_COLUMN_SORT_KEY.RUN_NAME });
    expect(screen.queryByRole('button', { name: 'Show absolute timestamps' })).not.toBeInTheDocument();
  });

  describe('column width', () => {
    const createGridColumn = (initialWidth: number) => {
      const gridOptions: GridOptions = { columnDefs: [{ colId: 'date', initialWidth }], rowData: [] };
      new Grid(document.createElement('div'), gridOptions, { modules: [ClientSideRowModelModule] });
      const columnApi = gridOptions.columnApi as ColumnApi;
      return { columnApi, column: columnApi.getColumn('date') as Column };
    };
    const showAbsolute = () => userEvent.click(screen.getByRole('button', { name: 'Show absolute timestamps' }));
    const showRelative = () => userEvent.click(screen.getByRole('button', { name: 'Show relative timestamps' }));

    test.each([150, 400])('widens a %s px column only while absolute timestamps need it', async (initialWidth) => {
      const props = createGridColumn(initialWidth);
      const { rerender } = renderTable(props);
      await showAbsolute();
      expect(props.column.getActualWidth()).toBe(Math.max(initialWidth, 240));
      // ag-grid recreates header cells when the sort order changes
      rerender(createTable(props, 'recreated'));
      await showRelative();
      expect(props.column.getActualWidth()).toBe(initialWidth);
    });

    test('keeps a width the user chose while absolute timestamps were shown', async () => {
      const props = createGridColumn(150);
      renderTable(props);
      await showAbsolute();
      props.columnApi.setColumnWidth(props.column, 300);
      await showRelative();
      expect(props.column.getActualWidth()).toBe(300);
    });

    test.each([
      ['columns are reset', (columnApi: ColumnApi) => columnApi.resetColumnState(), 150],
      [
        'a saved layout is applied',
        (columnApi: ColumnApi) => columnApi.applyColumnState({ state: [{ colId: 'date', width: 120 }] }),
        120,
      ],
    ])('stays wide enough for absolute timestamps when %s', async (_, changeLayout, relativeWidth) => {
      const props = createGridColumn(150);
      renderTable(props);
      await showAbsolute();
      changeLayout(props.columnApi);
      expect(props.column.getActualWidth()).toBe(240);
      await showRelative();
      expect(props.column.getActualWidth()).toBe(relativeWidth);
      changeLayout(props.columnApi);
      expect(props.column.getActualWidth()).toBe(relativeWidth);
    });
  });
});
