// 中文新闻分类 · TNEWS 15 类
import type { Preset } from './common'
import { e, b } from './common'

export const zhNews: Preset = {
  id: 'zh-news', name: '中文新闻分类 · TNEWS 15 类',
  blurb: 'CLUE 基准里的今日头条短新闻 15 分类，中文短文本分类的事实标准。',
  instructions: `你是中文新闻分类器。只按标题字面判断类别，不要补全正文。
story 故事：人情故事、生活趣闻、暖心或离谱的遭遇。
culture 文化：书画、戏曲、传统节日、历史掌故。
entertainment 娱乐：明星、综艺、影视、音乐、八卦。
sports 体育：赛事、球队、运动员、转会。
finance 财经：宏观经济、银行、货币政策、企业财报。
house 房产：楼盘、房价、租赁、装修家居。
car 汽车：新车上市、车型对比、车展、用车。
edu 教育：升学考试、学校、培训、校园政策。
tech 科技：芯片、互联网、手机、航天、人工智能。
military 军事：军队、装备、国防、演习。
travel 旅游：景点、线路、出行攻略、签证。
world 国际：外国政治、外交、国际冲突。
stock 股票：个股、指数、行情、涨停跌停。
agricultural 农业：种植、养殖、农产品价格、天气影响。
game 游戏：新游上线、版本更新、电竞赛事。`,
  schema: {
    category: e(['story','culture','entertainment','sports','finance','house','car','edu','tech','military','travel','world','stock','agricultural','game'], '标题所属的新闻类别，按指令里的规则选择。'),
    hard_news: b('是否为硬新闻（政策、经济、国际、军事），而不是娱乐或生活类。'),
  },
  context: '央行宣布下调存款准备金率0.5个百分点，释放长期资金约1万亿元',
};
