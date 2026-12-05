import * as XLSX from 'xlsx';
import dayjs from 'dayjs';

// Xuất một hoặc nhiều bảng ra file .xlsx
// sheets = [{ name: 'Tên sheet', rows: [{ 'Cột A': ..., 'Cột B': ... }], widths: [30, 12] }]
export function exportExcel(fileName, sheets) {
  const wb = XLSX.utils.book_new();
  for (const s of sheets) {
    const ws = XLSX.utils.json_to_sheet(s.rows.length ? s.rows : [{ 'Không có dữ liệu': '' }]);
    if (s.widths) ws['!cols'] = s.widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  }
  XLSX.writeFile(wb, `${fileName}_${dayjs().format('YYYYMMDD_HHmm')}.xlsx`);
}

export const fmtDate = (d) => (d ? dayjs(d).format('DD/MM/YYYY') : '');
