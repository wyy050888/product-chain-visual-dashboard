// 原型的整改记录按产品目录中的 SPU 码绑定；正式数据使用源表的 SPU 码。
// 按 SPU 配置演示值 [原始单件成本, 售价]，单位为元。平台费率沿用测算表示例的 2%。
const qcCorrectionSamplePrices={
 'CW-GH-DDYS-undef':[32.50,89],'CW-LJ-FYJXQNQ-A8821':[58.60,129],
 'CW-LJ-QNQ-A810':[62.70,139],'CW-LJ-QNQ-A818':[72.40,169],'CW-LJ-QNQ-A877':[58.20,129],'CW-LJ-QNQ-A878':[60.35,139],
 'CW-LJ-XHS-Q517':[48.75,109],'CW-LJ-XHS-Q534':[71.20,159],'CW-LJ-XHSYY-Q516':[45.80,99],
 'JOAE-GH-MRY-MRY058':[26.90,69],'JTSK-ZBAMQ-YM329':[42.80,99],'KDD-CF-FSJ-undef':[23.60,59],
 'KJ-CF-PBJ-0801S':[56.00,119],'KJ-GH-TXD-KZ-TX6':[18.30,49],'KJ-LJ-FLRSNT-2001E':[56.50,89],
 'KJ-LJ-XHS-KTS-0403':[47.60,99],'KJ-QJ-CZXCQ-2628':[41.20,109],'KJ-QJ-JYSCX-KXCQ57':[135.20,299],'KJ-QJ-XCQ-1911JC':[103.50,149],
 'KJ-SH-JXGTJ-6029':[37.70,89],'KJ-SH-WXSBCMY-KCMY2218T':[126.40,259]
};
// 销售渠道按演示整改项目配置，正式数据取对应项目的销售渠道。
const qcCorrectionSampleChannels={
 n01:'京东',n02:'天猫',n03:'拼多多',n04:'兴趣电商',n05:['兴趣电商','天猫'],n06:'兴趣电商',
 n07:'天猫',n08:'京东',n09:'兴趣电商',n10:'线下渠道',n11:'拼多多',n12:'兴趣电商',n13:'天猫',
 n14:'京东',n15:'TK',n16:'天猫',n17:'兴趣电商',n18:'亚马逊&其他跨境',n19:'京东',n20:'拼多多',
 o01:'天猫',o02:'京东',o03:'天猫',o04:'兴趣电商',o05:'京东',o06:'拼多多',
 o07:'线下渠道',o08:'天猫',o09:'天猫',o10:'兴趣电商',o11:'京东',o12:'拼多多',o13:'天猫',
 o14:'京东',o15:'线下渠道',o16:'亚马逊&其他跨境',o17:'天猫',o18:'兴趣电商',o19:'TK',o20:'天猫'
};
// 样例台账独立于项目进度台账，每条样例显式标注项目整改类型。金额以元、退货率以百分数记。
// 演示项目的未收退率，按改前、改后排列，与同期总退率使用相同分母和百分数单位。
const qcUnreceivedSamples={
 n01:[2.8,2.1],n03:[2.7,2.6],n05:[2.6,0.4],n06:[3.1,2.4],
 o01:[3.0,5.7],o03:[2.7,2.3],o05:[3.6,3.5],o06:[4.0,3.0],
 n07:[2.6,1.9],n08:[2.2,1.2],n09:[2.2,1.4],n10:[2.8,1.5],
 n11:[2.3,1.7],n12:[2.4,1.3],n13:[2.8,1.9],n14:[2.3,1.8],
 o07:[2.9,1.6],o08:[2.5,1.5],o09:[2.5,1.8],o10:[2.2,1.2],
 o11:[2.2,1.6],o12:[2.1,1.7],o13:[2.0,1.4],o14:[2.6,1.3]
};
const qcFactoryPaid=new Set(['n01','n06','n08','o03','o05','o09']);
// 样例按整改项目维护负责人和计划闭环日，不能从 SPU 的默认负责人或实际完成日倒推。
const qcCorrectionSamples=[
 ['n07','新品普通整改','清洁','窦辉身','01-25','KJ-SH-WXSBCMY-KCMY2218T','偏心轴端部间隙偏大，高速拍打时轴头碰到端盖，机身出现周期性敲击声。','调整轴端垫片厚度，分别在空载和贴紧床褥时检查异响。','01-06','01-06','01-24',1.1,1200,350,1670,9,6,8000,30,[9,8,8,7,7,6]],
 ['n08','新品专项整改','环境','张茗淳','02-25','CW-LJ-QNQ-A877','水箱接缝的密封圈装入槽内后局部扭曲，装满水静置时接缝慢慢渗水。','换用与槽宽匹配的密封圈，装配时检查圈面平整度，再做整箱保压检漏。','02-06','02-06','02-24',1.22,1310,370,1968,9.2,6.2,8600,31,[9,8,8,7,7,6]],
 ['n09','新品普通整改','厨房','王明洋','03-25','KDD-CF-FSJ-undef','刀座密封圈装配后局部变形，杯底出现渗水。','调整装配限位，装水静置后复测。','03-06','03-06','03-24',1.34,1420,390,2293,9.4,6.4,9200,32,[9,8,8,7,7,6]],
 ['n10','新品专项整改','个护&健康','王明洋','04-25','KJ-SH-JXGTJ-6029','手柄连接处配合偏松，按压时机身晃动。','调整连接件公差并复测手柄强度。','04-06','04-06','04-24',1.46,1530,410,2644,9.6,6.6,9800,33,[9,8,8,7,7,6]],
 ['n11','新品普通整改','清洁','魏涛','05-25','KJ-QJ-JYSCX-KXCQ57','吸嘴风道转角积尘，吸力逐渐下降。','调整风道转角，负载运行后复测吸力。','05-06','05-06','05-24',1.58,1640,430,3021,9.8,6.8,10400,34,[9,8,8,7,7,6]],
 ['n12','新品普通整改','环境','程相杰','06-25','CW-LJ-QNQ-A878','进风罩卡槽偏窄，清洁后难以装回。','调整卡槽公差，抽取不同批次样件交叉试装。','06-06','06-06','06-24',1.7,1750,450,3425,10,7,11000,35,[9,8,8,7,7,6]],
 ['n13','新品专项整改','厨房','王明洋','07-25','KJ-CF-PBJ-0801S','搅拌轴与轴套配合偏松，在打发较稠的蛋糊时，搅拌棒端部晃动明显。','补强轴套定位，测量装配后的轴端跳动，再用稠蛋糊做负载试验。','07-06','07-06','07-24',1.82,1860,470,3855,10.2,7.2,11600,36,[9,8,8,7,7,6]],
 ['n14','新品普通整改','个护&健康','王明洋','08-25','CW-GH-DDYS-undef','充电触点处容易积水，氧化后充电中断。','调整触点防水结构，湿干循环后检查充电。','08-06','08-06','08-24',1.94,1970,490,4312,10.4,7.4,12200,37,[9,8,8,7,7,6]],
 ['n15','新品专项整改','清洁','魏涛','12-26','KJ-QJ-CZXCQ-2628','吸口密封条在转弯时翘起，吸力下降。','调整密封条唇边，往返运行后复测负压。','12-01','12-01','',2.06,2080,510,4795,10.6,7.6,12800,38,[9,8,8,7,7,6]],
 ['n16','新品专项整改','环境','程相杰','12-26','CW-LJ-XHS-Q534','长风轮各段质量分布不均，高速档运行时机身振动，底座可听到连续嗡鸣。','在风轮总成装配后增加动平衡校正，按测得的偏重位置配平，再装入机身复测。分别在低档起转、高档稳态和切换风档时记录底座振动与噪声，并互换风轮和底座，以确认异常是否仍随同一只风轮出现。','12-01','12-01','',2.18,2190,530,5304,10.8,7.8,13400,39,[9,8,8,7,7,6]],
 ['n17','新品普通整改','厨房','王明洋','12-26','KJ-CF-PBJ-0801S','杯盖旋到半扣位置时就能压到启动开关，杯体尚未锁紧也可能启动。','将杯盖到位检测与启动开关联锁，逐项检查半扣、错位和完全锁紧时的启动响应。','12-01','12-01','',2.3,2300,550,5840,11,8,14000,40,[9,8,8,7,7,6]],
 ['n18','新品专项整改','个护&健康','王明洋','12-26','JOAE-GH-MRY-MRY058','温度传感器读数偏低，连续运行时接触面温度偏离设定值。','重新标定传感器，使用独立温度探头对照复测。','12-01','12-01','',2.42,2410,570,6402,11.2,8.2,14600,41,[9,8,8,7,7,6]],
 ['n19','新品专项整改','清洁','窦辉身','12-26','KJ-SH-WXSBCMY-KCMY2218T','滤框长边中段压紧不足，细尘绕过滤网进入风道，在出风口附近留下灰痕。','更换滤框压条，沿周边检查压痕是否连续，再用细尘负载观察出风侧残留。','12-01','12-01','',2.54,2520,590,6991,11.4,8.4,15200,42,[9,8,8,7,7,6]],
 ['n20','新品普通整改','厨房','王明洋','12-26','KDD-CF-FSJ-undef','杯盖卡扣根部偏薄，反复拆装后出现细裂。','加厚卡扣根部，循环拆装后检查裂纹。','12-01','12-01','',2.66,2630,610,7606,11.6,8.6,15800,43,[9,8,8,7,7,6]],
 ['o07','老品普通整改','清洁','杨绪平','01-25','KJ-QJ-XCQ-1911JC','地刷连接处止退结构偏松，反复拖动后刷头脱落。','调整止退结构并复测拔出力。','01-06','01-06','01-24',1.1,1200,350,1670,9,6,8000,30,[9,8,8,7,7,6]],
 ['o08','老品专项整改','环境','王志振','02-25','CW-LJ-QNQ-A818','导风叶与出口格栅夹角过小，高档出风时局部气流集中，出现尖锐啸叫。','调整导风叶角度，在各风档记录出风量并检查尖锐噪声。','02-06','02-06','02-24',1.22,1310,370,1968,9.2,6.2,8600,31,[9,8,8,7,7,6]],
 ['o09','老品普通整改','厨房','杨绪平','03-25','KJ-CF-PBJ-0801S','玻璃壶身与底盘间的密封件回弹不足，冷热交替后，壶底边沿会积出水珠。','更换底盘密封件，装满水反复加热并自然冷却，检查底盘边缘是否渗水。','03-06','03-06','03-24',1.34,1420,390,2293,9.4,6.4,9200,32,[9,8,8,7,7,6]],
 ['o10','老品普通整改','个护&健康','王志振','04-25','JTSK-ZBAMQ-YM329','滚轮轴套间隙过小，按摩头受压时滚轮偏向一侧，与支架摩擦后卡住。','调整轴套间隙，从不同方向按压按摩头并检查滚轮转动。','04-06','04-06','04-24',1.46,1530,410,2644,9.6,6.6,9800,33,[9,8,8,7,7,6]],
 ['o11','老品专项整改','清洁','杨绪平','05-25','KJ-QJ-JYSCX-KXCQ57','吸头转轴压装偏心，拖动时出现异响。','校准压装定位，在不同地面复测异响。','05-06','05-06','05-24',1.58,1640,430,3021,9.8,6.8,10400,34,[9,8,8,7,7,6]],
 ['o12','老品普通整改','环境','王志振','06-25','CW-LJ-QNQ-A810','进风格栅扣位偏紧，清洁后难以安装。','优化扣位导向，反复拆装验证配合。','06-06','06-06','06-24',1.7,1750,450,3425,10,7,11000,35,[9,8,8,7,7,6]],
 ['o13','老品专项整改','厨房','杨绪平','07-25','KJ-CF-PBJ-0801S','刀座底部转角过急，稠浆回流时带不走颗粒，清洗后底部仍有残渣。','将刀座流道转角改为圆弧，用含纤维食材制浆后检查杯底残留。','07-06','07-06','07-24',1.82,1860,470,3855,10.2,7.2,11600,36,[9,8,8,7,7,6]],
 ['o14','老品普通整改','个护&健康','王志振','08-25','KJ-GH-TXD-KZ-TX6','刀网局部贴合过紧，长时间运转时摩擦发热，接触皮肤的一侧温升明显。','均衡刀网与动刀的贴合压力，在连续运行后分区测量刀网表面温度。','08-06','08-06','08-24',1.94,1970,490,4312,10.4,7.4,12200,37,[9,8,8,7,7,6]],
 ['o15','老品专项整改','清洁','杨绪平','12-26','KJ-QJ-JYSCX-KXCQ57','吸管插入深度不足，往返吸扫时软管松动，吸力下降。','标明插管深度并调整卡扣，拖动软管后检查吸力。','12-01','12-01','',2.06,2080,510,4795,10.6,7.6,12800,38,[9,8,8,7,7,6]],
 ['o16','老品普通整改','环境','王志振','12-26','CW-LJ-XHSYY-Q516','风轮轴套定位不稳，高速运行时扇头抖动。','调整轴套定位，覆盖各风档复测振动。','12-01','12-01','',2.18,2190,530,5304,10.8,7.8,13400,39,[9,8,8,7,7,6]],
 ['o17','老品专项整改','厨房','杨绪平','12-26','KDD-CF-FSJ-undef','杯盖联锁开关行程偏短，合盖后偶发不能启动。','调整开关触点位置，复测开盖和合盖状态。','12-01','12-01','',2.3,2300,550,5840,11,8,14000,40,[9,8,8,7,7,6]],
 ['o18','老品普通整改','个护&健康','王志振','12-26','JTSK-ZBAMQ-YM329','按摩头连接处偏松，连续运行后出现异响。','调整紧固结构，长时负载运行后复查。','12-01','12-01','',2.42,2410,570,6402,11.2,8.2,14600,41,[9,8,8,7,7,6]],
 ['o19','老品专项整改','清洁','杨绪平','12-26','KJ-QJ-XCQ-1911JC','充电口支架仅单侧固定，斜向插拔充电线时接口受力摆动，充电接触不稳。','在接口两侧增加支撑，分别沿正向和斜向插拔充电线复核固定情况。','12-01','12-01','',2.54,2520,590,6991,11.4,8.4,15200,42,[9,8,8,7,7,6]],
 ['o20','老品普通整改','厨房','杨绪平','12-26','KJ-CF-PBJ-0801S','杯底残留区较深，清洗后仍有食材残渣。','优化杯底圆角，使用同一清洗流程复核残留。','12-01','12-01','',2.66,2630,610,7606,11.6,8.6,15800,43,[9,8,8,7,7,6]],
 ['n01','新品专项整改','清洁','魏涛','11-18','KJ-QJ-CZXCQ-2628','卡扣与壳体的配合间隙偏大，握住手柄来回吸扫时，尘杯会松动并发出碰响。','收紧卡扣配合公差，在装配工位抽查尘杯的拔出力，再用上下限尺寸的样件交叉试装。','11-03','11-04','11-16',1.4,3600,900,6020,9.6,6.3,14000,28,[9.6,9.2,8.5,7.8,6.9,6.2]],
 ['n02','新品普通整改','环境','程相杰','11-29','KJ-LJ-XHS-KTS-0403','包装内衬未托住机头，运输颠簸时机头反复撞击限位卡扣，开箱后会出现俯仰定位失效。','调整机头卡扣的咬合深度，在包装内增加支撑，再分别做振动和跌落试验，检查机头能否逐档定位。','11-08','11-09','',2.1,2400,680,5720,10.2,7.4,11000,33,[10.2,10.1,9.7,9.2,8.6,8.4]],
 ['n03','新品专项整改','个护&健康','王明洋','11-26','KJ-LJ-FLRSNT-2001E','导线跨过毯面压合边，反复折叠后发热片出现间歇断电。','调整线束走向和转弯余量，通电弯折毯面复查接触情况。','11-11','11-12','11-24',1.8,1700,730,3910,8.1,6.5,10000,38,[8.1,8.3,7.9,8,7.9,7.8]],
 ['n04','新品普通整改','厨房','王明洋','12-15','KDD-CF-FSJ-undef','杯盖胶圈截面偏小，锁紧后杯沿仍会渗水。','调整胶圈截面并用满杯样机复测密封性。','11-24','','',.85,4200,450,null,7.5,4.7,12000,32,[7.4,7.6,7.5,7.7,7.4,7.5]],
 // 仅校正装配位置，单台成本持平，首批仅计入一次复测费用。
 ['n05','新品普通整改','厨房','王明洋','10-26','KJ-CF-PBJ-0801S','探头夹片偏离定位槽，感温头未贴紧锅底，温控响应滞后。','校正夹片位置，在不同水量下复测断电温度。','10-08','10-09','10-24',0,1700,610,610,8.8,5.1,9000,31,[8.8,8.5,7.7,6.9,5.7,6.2]],
 ['n06','新品普通整改','清洁','窦辉身','11-15','KJ-SH-WXSBCMY-KCMY2218T','尘杯卡扣根部筋位过薄，重复开盖倒尘后卡舌变形，合盖时扣不紧。','补强卡扣根部筋位，循环开合后复测尘杯锁止力。','10-26','10-28','11-12',1.55,2000,570,4190,11.2,7.1,10500,35,[11.2,10.3,9.9,8.6,7.6,7.1]],
 ['o01','老品专项整改','清洁','杨绪平','11-20','KJ-QJ-JYSCX-KXCQ57','滚刷从地板推上厚地垫时负载突增，传动齿轮反复受力后磨损，滚刷间歇停转。','更换耐磨齿轮材料，在硬地板与地垫间循环切换，记录齿面磨损和滚刷转速变化。','11-02','11-03','11-19',3.4,2900,1300,12070,16.2,11.8,17000,58,[16.2,15.7,14.4,13.1,12.2,11.4]],
 ['o02','老品专项整改','环境','王志振','11-30','CW-LJ-FYJXQNQ-A8821','包装支撑点正对出风栅，堆叠受压后栅条向内弯曲，拆箱时可见变形。','将包装支撑点移至壳体加强筋，做堆码和模拟运输试验后检查栅条间距。','11-09','11-10','',1.9,2200,620,4960,13.1,8.7,11500,42,[13.1,12.9,12.4,12,11.5,11.2]],
 ['o03','老品普通整改','厨房','杨绪平','11-27','KJ-CF-PBJ-0801S','杯体与底座连接触点接触不稳，运行中偶发断电。','调整连接触点位置，反复取放杯体后复测。','11-13','11-14','11-25',1.2,3200,580,4830,10.3,7.7,13000,29,[10.3,9.9,9.2,8.1,7.9,7.5]],
 ['o04','老品普通整改','个护&健康','王志振','12-16','JTSK-ZBAMQ-YM329','按摩头受压时电机电流短时上升，保护判定时间过短，正常按压也会触发停机。','按电机负载曲线调整保护判定时间，分别验证正常按压和堵转时的停机响应。','11-25','','',2.9,2200,810,null,12.6,9.2,9000,54,[12.5,12.7,12.8,12.5,12.6,12.6]],
 ['o05','老品普通整改','环境','王志振','10-31','CW-LJ-XHS-Q517','摆头齿轮啮合偏紧，换向处润滑不足，扇头转到一侧时发出短促摩擦声。','复核齿轮模具尺寸，规定齿面涂脂位置和用量，在两个换向点分别试听。','10-13','10-14','10-30',2.35,2300,840,6410,11.7,9.1,11000,37,[11.7,11.5,11.6,11.3,11.0,10.9]],
 ['o06','老品专项整改','清洁','杨绪平','11-12','KJ-QJ-XCQ-1911JC','机身落入底座后触点压缩量不足，轻碰手柄就会断开充电。','修正底座定位尺寸，装配后检查触点压缩量，再轻推机身确认充电状态。','10-27','10-29','11-05',1.7,3600,980,7430,14.6,10.2,16000,36,[14.6,14.1,13.3,12.4,11.0,10.3]]
].map(([id,correctionType,category,owner,due,spuCode,cause,plan,planned,started,closed,unitCost,quantity,testCost,actualCost,before,expected,volume,returnLoss,trend])=>{
 const [unitCostBefore,price]=qcCorrectionSamplePrices[spuCode]??[];
 const unitCostAfter=Number.isFinite(unitCostBefore)?(Math.round(unitCostBefore*100)+Math.round(unitCost*100))/100:null;
 return {
  id,owner,closureDue:'2026-'+due,correctionType,type:correctionType.startsWith('新品')?'new':'old',category,spuCode,cause,plan,planned:'2026-'+planned,started:started&&'2026-'+started,closed:closed&&'2026-'+closed,
  unreceivedRates:qcUnreceivedSamples[id],salesChannels:qcCorrectionSampleChannels[id],price,platformRate:0.02,
  factoryCost:qcFactoryPaid.has(id)?unitCost:0,unitCost,unitCostBefore,unitCostAfter,quantity,testCost,actualCost,before,expected,volume,returnLoss,trend
 };
});

const qcCorrectionStatuses=[['planned','计划立项'],['started','实际立项'],['active','进行中'],['closed','整改闭环'],['effective','整改有效']];

function qcCorrectionVisible(row){
 return qcIncludesChain('cost-benefit',row.category);
}

function qcCorrectionSource(range){
 if(!qcUsesDecember(range))return qcCorrectionSamples;
 return qcCorrectionSamples.map(row=>({...qcDecemberRecord(row,['planned','started','closed','closureDue']),
  laterShipments:qcDecemberRows(qcLaterShipments[row.id]||[],['date'],range)}));
}

// 收益按项目归集，续批可跨月计入收益，但不重复计为当月闭环。
function qcCorrectionHasResult(row,[start,end]){
 const within=date=>date>=start&&date<=end;
 return qcCorrectionActualReduction(row,end)!=null&&
  (within(row.closed)||qcCorrectionShipments(row).some(batch=>within(batch.date)));
}

function qcCorrectionScope(type,category,range,{owner}={}){
 const rows=qcCorrectionSource(range).filter(row=>(type==='all'||row.type===type||row.correctionType===type)
  &&(category==='all'||row.category===category)&&qcCorrectionVisible(row)
  &&(!owner||row.owner.includes(owner)));
 // 收益台账只统计截至期末已有整改结论、且在所选期间有业务记录的项目。
 return {groups:qcCorrectionGroups(rows,...range),rows:rows.filter(row=>qcCorrectionHasResult(row,range))};
}

function qcCorrectionGroups(rows,start,end){
 const within=date=>date>=start&&date<=end;
 const closed=row=>within(row.closed);
 const match={started:row=>within(row.started),active:row=>Boolean(row.started&&row.started<=end&&(!row.closed||row.closed>end)),
  closed,effective:row=>closed(row)&&qcCorrectionFinance(row,start,end).effect==='整改有效'};
 return Object.fromEntries(Object.entries(match).map(([key,test])=>[key,rows.filter(test)]));
}

// 与新品销售趋势共用回看周期，进行中取各期末的项目数。
function qcCorrectionTrend(type,category,period,filter){
 const {start,cutoff}=bounds(period);
 return salesComboPeriods(period.mode,start,cutoff).map(point=>{
  const {groups}=qcCorrectionScope(type,category,[point.start,point.end],filter);
  const values=Object.fromEntries(Object.entries(groups).map(([key,items])=>[key,items.length]));
  const plan=qcInitiationPlan(pcPeoplePeriod(period.mode,point.start),type,category,filter);
  values.planned=plan.total;
  return {...point,values};
 });
}

function qcCorrectionMoney(value){return value==null?'—':fmt(value,2)}

// 原型用趋势样例的末值表示闭环后的退货率，闭环前不展示结果。
function qcCorrectionActualReduction(row,end){
 const after=row.trend?.at(-1);
 if(!row.closed||row.closed>end||!Number.isFinite(row.before)||!Number.isFinite(after))return null;
 return Math.round((row.before-after)*10)/10;
}

// 演示批次按售罄模拟销量，实际核算取 S 列销量（台）。
const qcLaterShipments={
 n05:[{date:'2026-11-18',units:600}],o05:[{date:'2026-11-20',units:450}]
};
function qcCorrectionShipments(row){
 if(!row.started)return [];
 return [{date:row.started,units:row.quantity,initial:true},...(row.laterShipments??qcLaterShipments[row.id]??[])];
}
function qcReceivedRate(total,unreceived){
 if(!Number.isFinite(total)||!Number.isFinite(unreceived)||unreceived<0||unreceived>total)return null;
 return Number((total-unreceived).toFixed(10));
}
function qcCorrectionUnitGain(gain,sales){
 return Number.isFinite(gain)&&Number.isFinite(sales)&&sales!==0?gain/sales:null;
}
function qcCorrectionFinance(row,start,end){
 const within=date=>date>=start&&date<=end;
 const shipments=qcCorrectionShipments(row);
 // 首批归入闭环月，续批归入出货月。
 const batches=shipments.filter(batch=>within(batch.initial&&row.closed?row.closed:batch.date));
 const sales=batches.length&&batches.every(batch=>Number.isFinite(batch.units))
  ?batches.reduce((sum,batch)=>sum+batch.units,0):null;
 const reduction=Number.isFinite(row.expected)&&Number.isFinite(row.before)?Math.round((row.before-row.expected)*10)/10:null;
 const actualReduction=qcCorrectionActualReduction(row,end);
 const [unreceivedBefore,unreceivedAfter]=row.unreceivedRates??[];
 const receivedBefore=qcReceivedRate(row.before,unreceivedBefore);
 const receivedAfter=qcReceivedRate(row.trend?.at(-1),unreceivedAfter);
 const verified=actualReduction!=null&&[receivedBefore,receivedAfter].every(Number.isFinite);
 const change=verified?receivedAfter-receivedBefore:null;
 // 《产品整改收益核算》J–O 列。工厂分摊比例只展示，不参与 R、U、W 列。
 const {price,unitCostBefore,unitCost,platformRate,factoryCost=0}=row;
 const factoryShare=Number.isFinite(unitCost)&&unitCost!==0&&Number.isFinite(factoryCost)?factoryCost/unitCost*100:null;
 // 单品投入只显示 L 列，U 列总投入仍包含原始成本 K。
 const unitInput=Number.isFinite(unitCost)?unitCost:null;
 const totalOutput=sales!=null&&Number.isFinite(price)?price*sales:null;
 const totalInvestment=[sales,unitCostBefore,unitInput].every(Number.isFinite)?sales*(unitCostBefore+unitInput):null;
 const margin=[price,platformRate,unitCostBefore].every(Number.isFinite)?price*(1-platformRate)-unitCostBefore:null;
 // R 列是回本所需的已收退率降幅。表格按百分数展示，V、W 使用未舍入的比率。
 const requiredDrop=margin!=null&&margin!==0&&Number.isFinite(unitCost)?unitCost/margin:null;
 const breakEven=requiredDrop==null?null:requiredDrop*100;
 const returnBenefit=verified&&requiredDrop!=null?-change/100-requiredDrop:null;
 const rawGain=returnBenefit!=null&&totalOutput!=null&&totalInvestment!=null
  ?(totalOutput-totalInvestment)*returnBenefit:null;
 const gain=rawGain==null?null:Math.abs(rawGain)<0.005?0:Math.sign(rawGain)*Math.round(Math.abs(rawGain)*100)/100;
 return {investedAt:shipments[0]?.date,sales,unitInput,totalInvestment,
  receivedBefore,receivedAfter:verified?receivedAfter:null,change,breakEven,totalOutput,unitGain:qcCorrectionUnitGain(rawGain,sales),
  factoryShare,reduction,actualReduction,gain,
  effect:gain==null?'':gain>0?'整改有效':'整改无效'};
}
