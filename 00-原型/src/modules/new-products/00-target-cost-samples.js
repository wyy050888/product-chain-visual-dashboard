// 仅用于新品成本卡及其明细，不改写项目台账。每对价格依次为目标、最终工厂供价（元）。
function nspCostSample(date,quoteDate,brand,name,type,category,season,productOwner,buyer,base,plus,imageId,productGrade,salesChannel){
 const versions=[['基础款',base],['中配款',plus]];
 const prices=i=>versions.map(([version,pair])=>({version,factory:pair[i]}));
 return {id:'cost-demo-'+date,name:brand+name,brand,type,category,season,productOwner,
  image:sampleProjectSource.find(p=>p.id===imageId)?.image,productGrade,salesChannel,
  actualLaunch:'2026-'+date,projectState:'已完成',targetCosts:prices(0),finalQuotes:type==='产品迭代'?prices(1).map(({version,factory})=>({version,after:factory})):prices(1),
  tasks:[{name:'封样报价',owner:buyer,done:true,completedAt:'2026-'+quoteDate}]};
}
const nspCostSamples=[
 nspCostSample('01-12','01-05','康佳','暖风机 H12','自选','环境','冬季品','张晓阳','李晴',[85,82],[119,116],14,'A','天猫'),
 nspCostSample('03-16','03-04','创维','吹风机 F3','自研','个护&健康','四季品','姚栋','陈晨',[115,110],[149,148],48,'S','兴趣电商'),
 nspCostSample('04-07','03-25','康佳','循环扇 C6','自选','环境','夏季品','张晓阳','刘畅',[80,78],[128,130],105,'B','京东'),
 nspCostSample('05-22','05-08','苏泊尔','破壁机 P8','自研','厨电','四季品','孟森祥','袁野',[186,180],[224,220],37,'A','天猫'),
 nspCostSample('06-15','06-03','美的','吸尘器 V2','自选','清洁','四季品','潘东跃','李晴',[209,203],[255,249],18,'A','京东'),
 nspCostSample('07-10','06-25','创维','落地扇 A7','自研','环境','夏季品','张晓阳','刘畅',[97,95],[138,137],111,'S','兴趣电商'),
 nspCostSample('08-21','08-07','康佳','按摩仪 M6','自选','个护&健康','四季品','姚栋','陈晨',[106,101],[160,156],39,'B','拼多多'),
 nspCostSample('09-09','08-26','海尔','除螨仪 D9','自研','清洁','四季品','潘东跃','袁野',[140,135],[185,179],55,'A','京东'),
 nspCostSample('10-03','09-18','苏泊尔','全功能洗地机 Q75','自研','清洁','四季品','潘东跃','袁野',[513,510],[610,null],69,'S','兴趣电商'),
 nspCostSample('10-12','09-25','美的','空气炸锅 K5','自选','厨电','四季品','孟森祥','陈晨',[152,150],[196,196],126,'A','天猫'),
 nspCostSample('10-20','10-12','创维','取暖器 A88','自研','环境','冬季品','张晓阳','李晴',[113,110],[168,165],15,'A','天猫'),
 nspCostSample('11-02','10-19','康佳','手持挂烫机 G8','自选','清洁','四季品','潘东跃','刘畅',[92,90],[126,135],8,'S','兴趣电商'),
 nspCostSample('11-16','11-04','海尔','加湿器 J6','自研','环境','冬季品','张晓阳','陈晨',[105,102],[148,142],50,'B','京东'),
 nspCostSample('11-25','11-12','康佳','颈椎按摩仪 M9','自选','个护&健康','四季品','姚栋','袁野',[121,120],[185,174],66,'A','拼多多'),
 nspCostSample('12-03','11-19','苏泊尔','多功能电锅 D2','自研','厨电','四季品','孟森祥','刘畅',[165,159],[212,210],49,'A','兴趣电商'),
 nspCostSample('12-10','11-26','创维','塔式暖风机 T9','产品迭代','环境','冬季品','张晓阳','李晴',[186,181],[239,231],28,'S','京东')
];
