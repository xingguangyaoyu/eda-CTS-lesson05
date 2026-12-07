export default {
  "id": "cts-lesson05",
  "lang": "zh",
  "duration": 192.516,
  "audioSha256": "d6135ba2f549511b0d41621d907157fd669ac0ba183d8721fb88cf255e43c318",
  "title": "均值中位数法",
  "scenes": [
    {
      "key": "problem",
      "chapter": 1,
      "title": "从布局到树",
      "start": 0.0,
      "cues": {
        "placement": {
          "start": 0.6375,
          "end": 6.5375,
          "marks": {
            "question": 5.6875
          }
        },
        "job": {
          "start": 7.1,
          "end": 17.95,
          "marks": {
            "split": 10.875,
            "mean": 13.2875,
            "repeat": 17.05
          }
        }
      },
      "params": {
        "allowTrial": true
      },
      "end": 19.226
    },
    {
      "key": "median",
      "chapter": 2,
      "title": "按秩切分",
      "start": 19.226,
      "cues": {
        "project": {
          "start": 21.851,
          "end": 26.076,
          "marks": {}
        },
        "cut": {
          "start": 29.351,
          "end": 41.2385,
          "marks": {
            "height": 39.6135
          }
        },
        "rank": {
          "start": 43.4135,
          "end": 55.338499999999996,
          "marks": {
            "tie": 45.4885,
            "order": 52.650999999999996
          }
        }
      },
      "params": {
        "allowTrial": true
      },
      "end": 56.62
    },
    {
      "key": "mean",
      "chapter": 3,
      "title": "从组均值连枝",
      "start": 56.62,
      "cues": {
        "means": {
          "start": 58.707499999999996,
          "end": 68.9075,
          "marks": {
            "left": 60.2825,
            "right": 63.332499999999996,
            "root": 67.4575
          }
        },
        "midpoint": {
          "start": 71.7325,
          "end": 78.9325,
          "marks": {}
        },
        "top": {
          "start": 81.1075,
          "end": 88.37,
          "marks": {
            "horizontal": 81.1075,
            "vertical": 83.045,
            "total": 87.7325
          }
        }
      },
      "params": {
        "allowTrial": true
      },
      "end": 89.646
    },
    {
      "key": "recurse",
      "chapter": 4,
      "title": "换轴递归",
      "start": 89.646,
      "cues": {
        "rec-left": {
          "start": 89.746,
          "end": 110.946,
          "marks": {
            "repeat": 92.8585,
            "switch": 97.696,
            "cut": 104.5085,
            "length": 110.3335
          }
        },
        "rec-right": {
          "start": 111.5085,
          "end": 120.04599999999999,
          "marks": {
            "cut": 111.5085,
            "length": 116.05850000000001
          }
        },
        "predict": {
          "start": 126.18350000000001,
          "end": 127.92099999999999,
          "marks": {}
        }
      },
      "params": {
        "allowTrial": true
      },
      "question": {
        "prompt": "从 R 到 A 和到 D 的路径一样长吗？",
        "choices": [
          "一样长",
          "到 D 更长"
        ],
        "answer": 1,
        "replies": [
          "第一段相同，第二段分别是 3 和 6。到 D 多走 3。",
          "对。两条路径第一段都是 6，而 D 的第二段多 3。"
        ]
      },
      "end": 129.2
    },
    {
      "key": "measure",
      "chapter": 5,
      "title": "沿路径记账",
      "start": 129.2,
      "cues": {
        "walk-a": {
          "start": 130.9375,
          "end": 137.1,
          "marks": {
            "first": 132.0375,
            "second": 133.1625,
            "total": 134.67499999999998
          }
        },
        "walk-d": {
          "start": 138.73749999999998,
          "end": 145.46249999999998,
          "marks": {
            "first": 139.7,
            "second": 140.98749999999998,
            "total": 142.7875
          }
        },
        "spread": {
          "start": 146.02499999999998,
          "end": 160.6375,
          "marks": {}
        }
      },
      "params": {
        "allowTrial": true
      },
      "end": 161.914
    },
    {
      "key": "scope",
      "chapter": 6,
      "title": "从长度到时序",
      "start": 161.914,
      "cues": {
        "limit": {
          "start": 164.26399999999998,
          "end": 181.314,
          "marks": {
            "wires": 167.51399999999998,
            "load": 169.8515,
            "launch": 171.214,
            "late": 175.164
          }
        },
        "lab": {
          "start": 183.464,
          "end": 191.2265,
          "marks": {}
        }
      },
      "params": {
        "allowTrial": true
      },
      "end": 192.516
    }
  ],
  "chapters": [
    {
      "id": 1,
      "title": "从布局到树"
    },
    {
      "id": 2,
      "title": "按秩切分"
    },
    {
      "id": 3,
      "title": "从组均值连枝"
    },
    {
      "id": 4,
      "title": "换轴递归"
    },
    {
      "id": 5,
      "title": "沿路径记账"
    },
    {
      "id": 6,
      "title": "从长度到时序"
    }
  ],
  "captions": [
    {
      "id": "placement-1",
      "start": 0.1,
      "end": 2.3375,
      "text": "布局上这四个点都在等时钟。"
    },
    {
      "id": "placement-2",
      "start": 2.9,
      "end": 6.5375,
      "text": "时钟从一个根出发，哪些点该共走一段路？"
    },
    {
      "id": "job-1",
      "start": 7.1,
      "end": 9.825,
      "text": "均值中位数法，简称 MMM。"
    },
    {
      "id": "job-2",
      "start": 10.3875,
      "end": 15.25,
      "text": "先用中位数把接收点分组，再用均值给每一组找分支点。"
    },
    {
      "id": "job-3",
      "start": 15.8125,
      "end": 17.95,
      "text": "然后在各组里重复这两步。"
    },
    {
      "id": "project-1",
      "start": 19.326,
      "end": 20.7135,
      "text": "先沿横坐标排。"
    },
    {
      "id": "project-2",
      "start": 21.276,
      "end": 26.076,
      "text": "四个点投到横轴上，排出来就是 A、B、C、D。"
    },
    {
      "id": "cut-1",
      "start": 26.6385,
      "end": 30.326,
      "text": "从中间两个名次之间切开，就是中位数切分。"
    },
    {
      "id": "cut-2",
      "start": 30.8885,
      "end": 34.551,
      "text": "图上的间隙在四和十之间，切线画在七。"
    },
    {
      "id": "cut-3",
      "start": 35.1135,
      "end": 41.2385,
      "text": "每边两个点，后面各切一次就到叶子；每层都对半分，整棵树就能尽量浅。"
    },
    {
      "id": "rank-1",
      "start": 41.801,
      "end": 44.301,
      "text": "真正决定分组的是排序名次。"
    },
    {
      "id": "rank-2",
      "start": 44.8635,
      "end": 47.5635,
      "text": "要是两个横坐标并列，就比纵坐标。"
    },
    {
      "id": "rank-3",
      "start": 48.126,
      "end": 55.338499999999996,
      "text": "看这个临时例子，C 比 B 低，所以同横坐标时，C 排在 B 前面，刚好分到两组。"
    },
    {
      "id": "means-1",
      "start": 56.72,
      "end": 59.72,
      "text": "分好组以后，两个坐标分别求平均。"
    },
    {
      "id": "means-2",
      "start": 60.2825,
      "end": 62.769999999999996,
      "text": "左组均值在坐标三、四。"
    },
    {
      "id": "means-3",
      "start": 63.332499999999996,
      "end": 65.395,
      "text": "右组在坐标十三、六。"
    },
    {
      "id": "means-4",
      "start": 65.9575,
      "end": 68.9075,
      "text": "全体一起平均，根在坐标八、五。"
    },
    {
      "id": "midpoint-1",
      "start": 69.47,
      "end": 72.3825,
      "text": "为什么根刚好在两个组均值的正中间？"
    },
    {
      "id": "midpoint-2",
      "start": 72.945,
      "end": 75.7325,
      "text": "因为两组人数相等，权重也就一样。"
    },
    {
      "id": "midpoint-3",
      "start": 76.295,
      "end": 78.9325,
      "text": "人数不等，根就会偏向人多的那组。"
    },
    {
      "id": "top-1",
      "start": 79.495,
      "end": 84.745,
      "text": "从根向两边走，水平方向各跨五格，竖直方向各跨一格。"
    },
    {
      "id": "top-2",
      "start": 85.3075,
      "end": 88.37,
      "text": "横竖两段加起来，每条根边都长六。"
    },
    {
      "id": "rec-left-1",
      "start": 89.746,
      "end": 91.271,
      "text": "第一刀已经分开左右。"
    },
    {
      "id": "rec-left-2",
      "start": 91.8335,
      "end": 97.1335,
      "text": "想象下一层还按横坐标切，窄条里的点可能仍然上下离得很远。"
    },
    {
      "id": "rec-left-3",
      "start": 97.696,
      "end": 100.496,
      "text": "改按纵坐标切，就能先把上下隔开。"
    },
    {
      "id": "rec-left-4",
      "start": 101.0585,
      "end": 103.946,
      "text": "横纵轮换是在两个方向轮流收缩。"
    },
    {
      "id": "rec-left-5",
      "start": 104.5085,
      "end": 108.8835,
      "text": "左组先按纵坐标分开，剩下单点就用它自己的坐标。"
    },
    {
      "id": "rec-left-6",
      "start": 109.446,
      "end": 110.946,
      "text": "两条新边各长三。"
    },
    {
      "id": "rec-right-1",
      "start": 111.5085,
      "end": 113.30850000000001,
      "text": "右组也看自己的纵坐标。"
    },
    {
      "id": "rec-right-2",
      "start": 113.87100000000001,
      "end": 116.7085,
      "text": "它的两个点隔得更远，新边各长六。"
    },
    {
      "id": "rec-right-3",
      "start": 117.271,
      "end": 120.04599999999999,
      "text": "所有组都只剩一个点，递归就到这儿。"
    },
    {
      "id": "predict-1",
      "start": 120.60849999999999,
      "end": 121.42099999999999,
      "text": "先停一下。"
    },
    {
      "id": "predict-2",
      "start": 121.98349999999999,
      "end": 123.43350000000001,
      "text": "两条根边都是六。"
    },
    {
      "id": "predict-3",
      "start": 123.99600000000001,
      "end": 127.92099999999999,
      "text": "从根一路走到 A 和 D，完整路径会一样长吗？"
    },
    {
      "id": "walk-a-1",
      "start": 129.29999999999998,
      "end": 131.475,
      "text": "先跟着蓝线，从根走到 A。"
    },
    {
      "id": "walk-a-2",
      "start": 132.0375,
      "end": 135.27499999999998,
      "text": "第一段长六，第二段长三，所以一共九。"
    },
    {
      "id": "walk-a-3",
      "start": 135.83749999999998,
      "end": 137.1,
      "text": "B 的路径也是九。"
    },
    {
      "id": "walk-d-1",
      "start": 137.6625,
      "end": 139.1375,
      "text": "再走橙线，到 D。"
    },
    {
      "id": "walk-d-2",
      "start": 139.7,
      "end": 143.4375,
      "text": "第一段还是六，第二段多加了六，所以一共十二。"
    },
    {
      "id": "walk-d-3",
      "start": 144.0,
      "end": 145.46249999999998,
      "text": "C 的路径也是十二。"
    },
    {
      "id": "spread-1",
      "start": 146.02499999999998,
      "end": 147.75,
      "text": "十二减九，差了三。"
    },
    {
      "id": "spread-2",
      "start": 148.3125,
      "end": 152.125,
      "text": "等人数分组只能让同一个父节点的两条边等长。"
    },
    {
      "id": "spread-3",
      "start": 152.6875,
      "end": 155.75,
      "text": "不同子树里的点可能一边紧、一边松。"
    },
    {
      "id": "spread-4",
      "start": 156.3125,
      "end": 160.6375,
      "text": "每层的这些长度一路加下来，根到叶还是会拉开。"
    },
    {
      "id": "limit-1",
      "start": 162.01399999999998,
      "end": 163.70149999999998,
      "text": "刚才量的是路径长度。"
    },
    {
      "id": "limit-2",
      "start": 164.26399999999998,
      "end": 166.7515,
      "text": "时钟偏斜要比信号什么时候到。"
    },
    {
      "id": "limit-3",
      "start": 167.314,
      "end": 170.6515,
      "text": "看两条等长导线，下支路挂上更大的负载。"
    },
    {
      "id": "limit-4",
      "start": 171.214,
      "end": 176.36399999999998,
      "text": "输入同时翻转，但用这个示意模型看，下支路的到达沿会晚一些。"
    },
    {
      "id": "limit-5",
      "start": 176.92649999999998,
      "end": 181.314,
      "text": "实际电路要结合负载、布线和缓冲估算延迟。"
    },
    {
      "id": "lab-1",
      "start": 181.8765,
      "end": 184.2265,
      "text": "接下来，布局里只移动一个点。"
    },
    {
      "id": "lab-2",
      "start": 184.789,
      "end": 191.2265,
      "text": "先查线长是在哪一层长出来的，再在局部试着搬回一个满足两项预算的位置。"
    }
  ],
  "ui": {
    "play": "播放",
    "pause": "暂停",
    "holdPlay": "暂停计时",
    "mute": "静音",
    "unmute": "取消静音",
    "trialIdle": "",
    "playFail": "无法开始播放。请再按一次播放。",
    "audioError": "音轨加载失败。请确认本地课件服务仍在运行。",
    "question": {
      "held": "思考计时已暂停",
      "seekNote": "已定位",
      "thinking": "秒后揭晓",
      "explanationPrefix": "",
      "explanationSuffix": " 秒后继续"
    }
  }
};
