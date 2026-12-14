"""Train the embedded household intent model using only built-in examples.
Run with Python, numpy and scikit-learn. No network, language model or user logs.
"""
from pathlib import Path
import json
import base64
import numpy as np
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.linear_model import LogisticRegression

root = Path(__file__).resolve().parents[1]
# Utterances are single clauses. Sequence, scope and negation are handled outside
# the classifier so a negative instruction cannot be turned into an action.
phrases = {
    'water': '给我拿瓶水 来瓶水 拿矿泉水 送水 送瓶水到书房 取水 把瓶装水拿过来 从冰箱拿饮用水 拿点水 去书房送水 接瓶水 我想喝水 我口渴了 有点渴 口干舌燥 喝的水呢 水送到书桌上 书房需要水 瓶装水 拿一瓶纯净水 带一瓶冰水过来 好渴呀 水',
    'meal': '擦擦桌子 清理餐桌 整理一下餐桌 餐桌收拾干净 餐桌打扫一下 把碗收了 洗碗 撤下餐盘 餐盘收回去 收拾碗盘 收走盘子 收空盘 空盘送回厨房 吃完饭了 饭后收桌 餐桌擦干净 收拾饭桌 饭桌脏了 桌上有污渍 清理桌面 桌子擦一下 餐具归位 撤盘 餐厅清理',
    'tidy': '收拾客厅 整理客厅 客厅收纳 客厅太乱了 把客厅弄整齐 整理茶几 收纳茶几物品 整理沙发前面的东西 小桌收干净 收拾下茶几 桌上的杂物归位 清理客厅 电视柜前东西整理好 客厅收拾一下 收纳一下 收好客厅杂物 茶几乱糟糟的',
    'remote': '收遥控器 找遥控 放好遥控板 摆好电视遥控器 收好遥控 把遥控器拿回去 遥控器归位 茶几的遥控器收起来 电视遥控放回原处 遥控器 摇控器',
    'book': '把书收好 整理书本 收书 收走这本书 书放好 收拾书籍 精装书归位 茶几那本书放回去 书本收起来 归还书本 客厅的书收一下 那本书摆正 整理书 收起读物 书本 书籍 书',
    'toy': '玩具收好 收拾玩具 把小熊放回去 玩偶归位 把熊摆好 收起布偶 公仔收纳 收拾毛绒玩具 泰迪熊归位 收一下茶几上的玩具 收玩具 玩具熊 小熊 布娃娃',
    'dock': '去充电 充电 回桩 回到充电座 回充 充电去 给自己充电 回去补电 回基站 归位休息 返回底座 返回充电桩 电量不足 你去休息 回家 回充电站 补充电量',
    'patrol': '巡视 巡查 巡逻 看看家里 家中转一圈 绕屋一周 巡一圈 检查家里有什么家务 全屋巡查 到处看看 家里走一遍 看看还有什么要整理 打理一下家 整理一下家 在家转转 查看屋里 巡视住宅',
    'terrace': '巡看露台 去院子看看 看看露台 去泳池旁看看 到庭院走走 院子巡逻 检查庭院 露台走一圈 巡视泳池 去露台 院里逛逛 露台 泳池 庭院',
    'other': '打开电视 电视关机 把电视调大声 点亮灯 洗衣服 放首歌 我想出去 不知道 未知的操作 随便做点什么 清洁厕所 入睡了 去开门 晒衣服 叠衣服 我饿了 去做饭 做晚餐 去书房 打扫书房 整理书房 客厅的灯 书房 说说天气 帮忙打电话 倒垃圾 洗杯子 你好 谢谢 你叫什么名字 大家好 浇花 看电影 把书读给我听 推荐一本书 读书 玩游戏 整理卧室 拿个苹果 关窗 把桌子搬走 找钥匙 拿包 清洗冰箱 打开冰箱 拖地 扫地 拿毛巾 修理水管 马桶漏水 水果 买水果 水壶 水温 开热水 水龙头 浴缸放水 打开淋浴 给花浇水 倒掉脏水 水电费 洗澡 排水 卧室的书 取消 暂停 回到客厅 查看电量 充电器回收 联系家人 吃饭了吗',
}
# The four household-care actions share common words with water delivery and patrol.
# Unsupported care requests are contrast examples, never executable classes.
phrases.update({
    'pet': '帮猫添水 猫碗没水了 照顾猫咪喝水 宠物饮水机补水 给橘猫加点水 给小猫加水 猫的水盆快空了 水碗见底了 宠物碗加水 让小猫喝点水 给猫主子倒水 添满猫碗 看看猫的水够不够 饮水站缺水 给猫猫补水 毛孩子渴了 猫粮旁的水快没了 猫猫想喝水 小猫水盆添水 宠物喝水 给猫加水 猫咪渴了 猫碗补充清水 喵星人没水喝 添点水给猫 饮水碗空了 给毛球补充饮水 往猫盆里加水 猫咪饮水机空了',
    'child': '儿童安全巡查 家里有孩子查一下隐患 查一下孩子的活动区 看看有没有对小朋友危险的东西 儿童防护检查 检查浴缸积水 帮我看看抽屉锁 检查宝宝周围 检查家里儿童安全 小孩安全检查 查查儿童房 孩子在家排查危险 查查宝宝的安全隐患 儿童安全查一圈 看看童锁有没有开 巡视儿童区域 查查危险的地方 小朋友在家能不能查一下 检查儿童防护 排查幼儿风险 查一下玩耍区 检查儿童锁 看看浴缸有没有水 检查家里有哪些危险 查一下宝宝附近 小朋友安全巡检 看看有没有安全隐患',
    'night': '点亮起夜灯 长辈要起夜 老人要去卫生间 开夜灯 奶奶晚上上厕所 开走廊小夜灯 查看起夜路线 到厕所的路亮一下 老人夜间照明 点亮过道 晚上起床去洗手间 起夜照明 去厕所的路太黑了 帮爷爷开地脚灯 看看去公卫的过道 奶奶要起夜 照亮卫生间的路 给老人开夜灯 检查夜间通道 起夜通道检查 晚上有些黑给奶奶开盏灯 看看老人走路的地方 过道夜灯 打开引导灯 点亮去厕所的灯 帮外婆把路照亮 开盏小灯方便起夜',
    'checkin': '去问候老人 问爷爷好 向老人问安 去长辈房报个平安 请问候长辈 看看外公 关心奶奶 去看看家中老人 看看爷爷怎么样 陪老人打个招呼 问问外婆是否需要帮忙 帮我看看父母 看看长者 老人问候 跟奶奶问好 长辈问安 帮我问问老人好不好 去长辈房打招呼 确认老人是否需要帮助 向奶奶问安 询问长辈 去探望爷爷 帮我看望奶奶 长者关怀 老人报平安 看看老人还好吗 关照一下老人 陪长辈说声你好 问候爸爸妈妈',
})
phrases['toy'] += ' 把公仔放回去 收走这个公仔 帮我收一下公仔'
phrases['dock'] += ' 自己补电 到底座补电 该补充一下电量了 回去充个电'
phrases['other'] += (' 老人要吃药 给猫吃药 给小朋友吃药 照顾孩子 独自带孩子 给狗吃巧克力 看着孩子洗澡 帮娃洗澡 小孩落水 儿童在浴室 给小朋友放热水 孩子要喝水 给爷爷送水 老人想喝水 帮奶奶倒水 给猫喂药 老人跌倒了 抱起老人 喂猫粮 给小猫喝牛奶 给小狗喂药 诊断老人 叫救护车 给老人打针 看看孩子有没有发烧 给小孩测体温 给宠物配药 照顾小狗 帮我遛狗 我要关掉夜灯 取消儿童锁 老人护理 小孩过来 猫猫在干什么 该吃药了 奶奶不舒服 猫咪生病了 检查饮水温度')
phrases['pet'] += ' 给狗狗补充清水 柯基渴啦 狗碗里面没有水 狗的水碗补一下 帮小狗加点水 给狗加水 给柯基添水 汪汪口渴了 小狗想喝水 水盆快见底了 英短口渴了 给蓝白猫补水 帮蓝白加水 英短的碗空了 看看狗狗的饮水站 狗狗水不够 狗狗水盆补水 狗的饮水机要空了 给柯基碗里倒些水'
phrases['other'] += ' 给小猫换水 给柯基换水 清洗狗碗 喂狗粮 给狗洗澡 帮小狗喂饭 遛柯基 看看小狗'
prefixes = ['', '帮忙', '麻烦你', '请', '帮我把', '我想让你', '机器人', '你去', '能不能', '现在', '去', '给我']
suffixes = ['', '吧', '呀', '一下', '好吗', '就行', '可以吗', '啦']
# Room mentions and movement are not permission to move objects. The local
# destination parser handles navigation, including when this fallback says other.
phrases['other'] += (' 客厅 餐桌 餐厅 茶几 沙发旁 书桌旁边 我在客厅 我在餐厅 客厅有人 餐桌旁有人'
                     ' 去客厅 在客厅待命 去客厅等一下 到客厅站一会 去餐厅等候 在沙发边待着'
                     ' 过来陪我 先等我一下 在原地别走 到厨房待一会 你去门口等我 停到餐桌旁边'
                     ' 客厅里有什么 餐桌上有什么 去书房陪我 在书房待着 到客厅来 先别干活')
examples, labels = [], []
for tag, lines in phrases.items():
    for i, action in enumerate(lines.split()):
        for j, prefix in enumerate(prefixes):
            examples.append(prefix + action + (suffixes[(i+j) % len(suffixes)] if j else ''))
            labels.append(tag)
vec = CountVectorizer(analyzer='char', ngram_range=(1, 2), binary=True, min_df=5)
X = vec.fit_transform(examples)
model = LogisticRegression(C=2, class_weight='balanced', solver='lbfgs', max_iter=400, tol=1e-6)
model.fit(X, labels)
W = model.coef_.T
scale = float(abs(W).max()/127)
weights = np.clip(np.rint(W/scale), -127, 127).astype('int8')
bias = model.intercept_.round(5)
vocab = vec.get_feature_names_out().tolist()
data = dict(labels=model.classes_.tolist(), scale=scale, bias=bias.tolist(), vocab=vocab,
            weights=base64.b64encode(weights.tobytes()).decode('ascii'))
out = root/'src'/'intent-model.json'
out.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')
# Manually authored holdout clauses do not enter model.fit.
held = json.loads((root/'tools'/'intent-holdout.json').read_text(encoding='utf-8'))
samples = [(text, tag) for tag, sentences in held.items() for text in sentences]
assert not set(examples).intersection(x for x, _ in samples)
logits = vec.transform([x for x, _ in samples]) @ (weights*scale) + bias
misses = []
for (text, tag), scores in zip(samples, logits):
    p = np.exp(scores - scores.max())
    p /= p.sum()
    guess = model.classes_[p.argmax()] if p.max() >= .58 else 'other'
    if guess != tag:
        misses.append((text, tag, guess, round(float(p.max()), 3)))
report = dict(training=len(examples),classes=len(model.classes_),base=len(set(x for line in phrases.values() for x in line.split())),features=len(vocab),parameters=W.size+len(bias),bytes=out.stat().st_size,
              holdout=len(samples),correct=len(samples)-len(misses),misses=misses)
(root/'.test').mkdir(exist_ok=True)
(root/'.test'/'intent-eval.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(report)
