// 未指定快捷项时按默认/继承区间判断；空字符串表示用户手选，即使日期恰好重合也显示“日”。
function isRecent30DayRange(range,today,shift){
 return range&&(range.dayPreset===undefined||range.dayPreset==='30')&&
  range.end===today&&range.start===shift(today,-29);
}
function periodDayLabel(range,today,shift){
 return isRecent30DayRange(range,today,shift)?'近30日':'日';
}
function periodDayRange({start,end,dayPreset}){
 return dayPreset===undefined?{start,end}:{start,end,dayPreset};
}
