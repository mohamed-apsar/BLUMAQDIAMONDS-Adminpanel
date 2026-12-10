
import { useState } from 'react';
import { createRoot } from 'react-dom/client';

import {
  ConfirmationDialog,
  DataTable,
  DateRangeFilter,
  ErrorState,
  LoadingState,
  Pagination,
  SearchBar,
  StatusToggle,
} from '../src/components/AdminComponents.jsx';

import '../src/styles/index.css';

export function Fixture() {
  const [query, setQuery] = useState('');
  const [range, setRange] = useState({
    start: '',
    end: '',
  });
  const [result, setResult] = useState('');
  const [checked, setChecked] = useState(false);
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(false);

  return (
    <>
      <SearchBar
        label="Search fixture"
        value={query}
        onChange={setQuery}
        onSearch={setResult}
      />

      <DateRangeFilter
        {...range}
        onChange={setRange}
        onApply={({ start, end }) =>
          setResult(start + ' to ' + end)
        }
        onReset={() => {
          setRange({ start: '', end: '' });
          setResult('Reset');
        }}
      />

      <StatusToggle
        label="Fixture status"
        checked={checked}
        onChange={setChecked}
      />

      <Pagination
        page={page}
        pages={2}
        onPage={setPage}
      />

      <button
        type="button"
        onClick={() => setDialog(true)}
      >
        Open confirmation
      </button>

      <ConfirmationDialog
        open={dialog}
        title="Confirm fixture action"
        onCancel={() => setDialog(false)}
        onConfirm={() => {
          setDialog(false);
          setResult('Confirmed');
        }}
      />

      <LoadingState />

      <ErrorState
        onRetry={() => setResult('Retried')}
      />

      <DataTable
        label="Fixture table"
        columns={[
          { key: 'value', label: 'Value' },
        ]}
        rows={[]}
        rowKey={(row) => row.id}
      />

      <DataTable
        label="Populated fixture"
        columns={[
          { key: 'value', label: 'Value' },
        ]}
        rows={[
          {
            id: 'fixture',
            value: 'Synthetic row',
          },
        ]}
        rowKey={(row) => row.id}
      />

      <output aria-label="Fixture result">
        {result}
      </output>
    </>
  );
}

createRoot(document.getElementById('root')).render(
  <Fixture />
);
