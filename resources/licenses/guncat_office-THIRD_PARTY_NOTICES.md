# Office Studio v4（guncat_office）第三方参考与许可说明

> 电脑版说明：以下内容摘录自上游鸿蒙版 `entry/src/main/resources/rawfile/licenses/THIRD_PARTY_NOTICES.md` 的 §2.6，供合规页 / 许可说明引用。
> 上游将 `guncat_office` 标注为 Apache-2.0-NC；电脑版仓库整体以根目录 `LICENSE`（Apache License 2.0）分发，具体以仓库根 `LICENSE` 为准。
> 两份 MIT 许可原文随包位于 `resources/licenses/dsh-pptx-animation-MIT.txt` 与 `resources/licenses/ppt-cinematic-animation-MIT.txt`。

## 2.6 Office Studio v4（`guncat_office`）参考与许可

`guncat_office` 为本项目原创实现的随包纯 Python 设计引擎。其中 PPT 原生动画 OOXML 编译器（`ppt_motion.py`）在实现上参考并改写了以下 MIT 许可项目的代码/结构；电影感动画与排版方法参考了第二项的公开文档（未直接复制代码）。原许可与版权声明如下：

### player462/dsh-pptx-animation（MIT）

- 来源：https://github.com/player462/dsh-pptx-animation
- 参考文件：`scripts/pptx_anim_compiler.py`、`PITFALLS.md`
- Copyright (c) 2026 YG
- 许可原文：`resources/licenses/dsh-pptx-animation-MIT.txt`

### Cennyk-learner/ppt-cinematic-animation（MIT）

- 来源：https://github.com/Cennyk-learner/ppt-cinematic-animation
- 参考：SKILL.md、references/{taste,motion,pipeline,pitfalls,typography}.md 的电影感动画/审美/排印方法论（原创改写，未拷贝代码）。
- Copyright (c) 2026 Cennyk-learner
- 许可原文：`resources/licenses/ppt-cinematic-animation-MIT.txt`（其余条款与 dsh-pptx-animation 的 MIT 文本相同）。

### 参考归档中的技能方法论

外部公开技能集合（覆盖 doubao / workbuddy / qwenwork / xiaoyiwork / chatgpt 等平台）中的 PPT / Word / Excel 技能仅作为设计、内容、QA 方法论的参考来源；技能文档与工具包均为适配本运行环境后的原创重写，不包含专有技能原文或受限制代码。

## 本机 Python 第三方库

电脑版不随包分发 Python 解释器与第三方 Python 库；`run_python` / `run_command` 的 `python3` 与随包 `guncat_office` 使用本机 Python 环境中的第三方库（python-pptx、python-docx、openpyxl、XlsxWriter、Pillow、lxml、numpy、pandas、matplotlib、scipy 等），其许可与版权声明以各自发行版为准。
