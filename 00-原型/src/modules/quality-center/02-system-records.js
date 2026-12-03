// 原型台账样例。一条稽核记录对应一个不符合项，一条实际培训记录对应一次课程。
const qcSystemDemo=(()=>{
 const owner='冯一丹';
 const document=(level,status,due,controlled='')=>({owner,level,status,due,controlled});
 const finding=(date,category,problem,verification='待验证')=>({owner,date,category,problem,verification});
 const course=(date,title,dimension,expected,attended,passed,status='已开展')=>({
  lecturer:owner,date,title,dimension,expected,attended,passed,status
 });
 return {
  documents:[
   document('流程','旧版更新','2026-10-25','2026-11-02'),
   document('流程','新增','2026-11-08','2026-11-08'),
   document('流程','IP5 更新','2026-11-12','2026-11-15'),
   document('流程','旧版更新','2026-11-26'),
   document('流程','作废','2026-11-10','2026-11-09'),
   document('SOP','新增','2026-11-10','2026-11-09'),
   document('SOP','旧版更新','2026-11-18','2026-11-20'),
   document('表单','IP5 更新','2026-11-21','2026-11-18'),
   document('表单','新增','2026-11-25'),
   document('表单','取消','2026-11-12','2026-11-10'),
   document('企业标准','新增','2026-11-12','2026-11-12'),
   document('企业标准','旧版更新','2026-11-19','2026-11-24'),
   document('企业标准','新增','2026-11-27'),
   document('企业标准','取消','2026-11-04','2026-11-03')
  ],
  findings:[
   finding('2025-12-10','个护','受控记录缺失','闭环'),
   finding('2026-09-20','厨电','抽样记录缺失'),
   finding('2026-10-20','清洁','漏填批次'),
   finding('2026-11-03','清洁','漏填批次','闭环'),
   finding('2026-11-12','环境','引用过期版本','闭环'),
   finding('2026-11-16','个护','受控记录缺失'),
   finding('2026-11-18','厨电','抽样记录缺失'),
   finding('2026-11-19','健康','漏填批次','取消')
  ],
  courses:[
   course('2026-10-14','进料抽检','风险控制',12,10,9),
   course('2026-11-06','进料抽检','风险控制',10,9,8),
   course('2026-11-13','进料抽检','风险控制',8,7,6),
   course('2026-11-18','新品封样','新品提质',16,15,13),
   course('2026-11-25','客退复盘','存量整改',10,9,8),
   course('','质量记录归档','风险控制',15,0,0,'未开展')
  ]
 };
})();
