const qcDecember={month:'2026-12',start:'2026-12-01',week:'2026-11-30',asOf:'2026-12-03',end:'2026-12-31'};

function qcUsesDecember([start,end]=[]){
 return start>=qcDecember.week&&end>=qcDecember.start&&end<=qcDecember.end;
}

// 按同一行的日期先后映射到 12 月前几天，便于原型在当前截点筛选。
function qcDecemberRecord(row,fields){
 const dates=fields.map(field=>String(row[field]??'').slice(0,10));
 const validDates=dates.filter(date=>/^\d{4}-\d{2}-\d{2}$/.test(date));
 const earlier=[...new Set(validDates.filter(date=>date<qcDecember.start))].sort();
 const lastDay=Math.min(3,...validDates.filter(date=>date.startsWith(qcDecember.month+'-')).map(date=>+date.slice(8)));
 const copy=Array.isArray(row)?row.slice():{...row};
 fields.forEach((field,index)=>{
  const date=dates[index],rank=earlier.indexOf(date);
  if(rank>=0){
   const day=Math.min(earlier.length===1?2:rank+1,lastDay);
   copy[field]=qcDecember.month+'-0'+day+String(row[field]).slice(10);
  }else if(/^\d{4}-\d{2}-\d{2}$/.test(date)&&date>qcDecember.end){
   copy[field]=qcDecember.end+String(row[field]).slice(10);
  }
 });
 return copy;
}

function qcDecemberRows(rows,fields,range){
 return qcUsesDecember(range)?rows.map(row=>qcDecemberRecord(row,fields)):rows;
}

function qcDecemberAuditHistory(rows){
 // 将原先的上期观察用于对照，避免同一条记录换日期后被计为复发。
 return rows.filter(row=>row.date.startsWith('2026-10-')).map(row=>({...row,date:'2026-11-01'}));
}
