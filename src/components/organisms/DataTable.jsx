"use client";

import { useEffect, useMemo, useState } from "react";
import TableToolbar from "../molecules/TableToolbar";
import Pagination from "../molecules/Pagination";

export default function DataTable({
  title,
  columns,
  data,
  search,
  setSearch,
  onAdd,
  onBulkUpload,
  loading,

  segment,
  setSegment,
  year,
  setYear,
  segmentOptions,
  yearOptions,
   selectedStudents,
  onSelectStudent,
  onSelectAll,
    showSelection,
  onAssignAll,
  canDeleteBatch,
  onDeleteBatch,
  onExport,

}){

  const [page, setPage] =
    useState(1);


    useEffect(() => {
  setPage(1);
}, [data, search, segment, year]);

  const pageSize =5;

 const filteredData = useMemo(() => {
  return data || [];
}, [data]);


const totalPages = Math.max(
  1,
  Math.ceil(filteredData.length / pageSize)
);


const currentPage = Math.min(
  page,
  totalPages
);


const paginatedData = useMemo(() => {
  const startIndex =
    (currentPage - 1) * pageSize;

  return filteredData.slice(
    startIndex,
    startIndex + pageSize
  );
}, [filteredData, currentPage]);

  const allFilteredSelected =
  filteredData.length > 0 &&
  filteredData.every((student) =>
    selectedStudents?.includes(student._id)
  );

  return (
    <div className="institute-table-shell">
      <TableToolbar
        title={title}
        search={search}
        setSearch={setSearch}
        onAdd={onAdd}
        onBulkUpload={onBulkUpload}
        segment={segment}
        setSegment={setSegment}
        year={year}
        setYear={setYear}
        segmentOptions={segmentOptions}
        yearOptions={yearOptions}
        showSelection={showSelection}
        filteredCount={filteredData.length}
        onAssignAll={onAssignAll}
        canDeleteBatch={canDeleteBatch}
        onDeleteBatch={onDeleteBatch}
        onExport={onExport}
      />

      <div className="institute-table-scroll">
        <table className="institute-table">
          <thead>
            <tr>
              {showSelection && (
                <th className="w-12">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={() => onSelectAll(filteredData)}
                  />
                </th>
              )}
              <th className="w-20">Sr. No.</th>
              {columns.map((column) => (
                <th key={column.key}>{column.title}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paginatedData.map((row, index) => {
              const serialNo = (currentPage - 1) * pageSize + index + 1;

              return (
                <tr key={row.id || row._id || index}>
                  {showSelection && (
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedStudents?.includes(row._id)}
                        onChange={() => onSelectStudent(row._id)}
                      />
                    </td>
                  )}
                  <td>{serialNo}</td>
                  {columns.map((column) => (
                    <td key={column.key}>
                      {column.render ? column.render(row) : row[column.key]}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="institute-table-footer">
        <span className="text-sm text-slate-500">
          Showing {paginatedData.length} of {filteredData.length} records
        </span>
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          setPage={setPage}
        />
      </div>
    </div>
  );
}