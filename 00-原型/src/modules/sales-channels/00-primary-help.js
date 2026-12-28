// 各看板与产品抽屉共用文案，判定逻辑由 upMainSalesChannel 维护。
const primaryChannelRule='主销渠道为统计周期内累计 GSV 最高且大于 0 的渠道。';
function primaryChannelHelp(){
 return `<span class="metric-help" role="button" tabindex="0" aria-label="查看主销渠道判定规则" data-preserve-terms data-metric-rule="${primaryChannelRule}"></span>`;
}
