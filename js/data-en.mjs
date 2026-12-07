export default {
  "id": "cts-lesson05",
  "lang": "en",
  "duration": 210.88129166666667,
  "audioSha256": "d9f703559fba40c9f96a680841ed7bf4a83b21707c2b6987f5702cc8cbd64f62",
  "title": "Method of Means and Medians",
  "scenes": [
    {
      "key": "problem",
      "chapter": 1,
      "title": "From placement to a tree",
      "start": 0.0,
      "cues": {
        "placement": {
          "start": 0.039999999999999994,
          "end": 7.029999999999999,
          "marks": {
            "question": 6.08
          }
        },
        "job": {
          "start": 7.5060416666666665,
          "end": 19.862458333333333,
          "marks": {
            "split": 12.534458333333333,
            "mean": 15.134958333333332,
            "repeat": 18.112458333333333
          }
        }
      },
      "params": {
        "allowTrial": true
      },
      "end": 20.33395833333333
    },
    {
      "key": "median",
      "chapter": 2,
      "title": "Split by rank",
      "start": 20.33395833333333,
      "cues": {
        "project": {
          "start": 22.76225,
          "end": 30.042916666666663,
          "marks": {}
        },
        "cut": {
          "start": 30.407916666666665,
          "end": 46.557,
          "marks": {
            "height": 45.207
          }
        },
        "rank": {
          "start": 47.897,
          "end": 60.760666666666665,
          "marks": {
            "tie": 49.82450000000001,
            "order": 56.276
          }
        }
      },
      "params": {
        "allowTrial": true
      },
      "end": 61.22141666666667
    },
    {
      "key": "mean",
      "chapter": 3,
      "title": "Connect the group means",
      "start": 61.22141666666667,
      "cues": {
        "means": {
          "start": 61.59891666666667,
          "end": 74.55670833333335,
          "marks": {
            "left": 64.86220833333334,
            "right": 67.85541666666667,
            "root": 72.68170833333335
          }
        },
        "midpoint": {
          "start": 75.90583333333333,
          "end": 86.82620833333334,
          "marks": {}
        },
        "top": {
          "start": 88.52079166666668,
          "end": 96.26079166666666,
          "marks": {
            "horizontal": 88.52079166666668,
            "vertical": 90.25829166666668,
            "total": 95.16079166666667
          }
        }
      },
      "params": {
        "allowTrial": true
      },
      "end": 96.73620833333334
    },
    {
      "key": "recurse",
      "chapter": 4,
      "title": "Alternate the axis",
      "start": 96.73620833333334,
      "cues": {
        "rec-left": {
          "start": 96.77620833333334,
          "end": 120.03979166666666,
          "marks": {
            "repeat": 100.41220833333333,
            "switch": 106.38133333333333,
            "cut": 113.13420833333333,
            "length": 119.25229166666666
          }
        },
        "rec-right": {
          "start": 120.40479166666667,
          "end": 132.08608333333333,
          "marks": {
            "cut": 120.40479166666667,
            "length": 126.811875
          }
        },
        "predict": {
          "start": 136.58558333333332,
          "end": 142.17558333333332,
          "marks": {}
        }
      },
      "params": {
        "allowTrial": true
      },
      "question": {
        "prompt": "Are the complete paths from R to A and D equal?",
        "choices": [
          "They are equal",
          "The path to D is longer"
        ],
        "answer": 1,
        "replies": [
          "The first edges match. The second edges are 3 and 6, so D is farther by 3.",
          "Correct. Both first edges are 6, and D adds 3 more on its second edge."
        ]
      },
      "end": 142.63058333333333
    },
    {
      "key": "measure",
      "chapter": 5,
      "title": "Add up each path",
      "start": 142.63058333333333,
      "cues": {
        "walk-a": {
          "start": 143.19558333333333,
          "end": 153.437875,
          "marks": {
            "first": 145.80491666666668,
            "second": 147.91283333333334,
            "total": 149.62533333333334
          }
        },
        "walk-d": {
          "start": 154.52191666666667,
          "end": 164.9727916666667,
          "marks": {
            "first": 156.53691666666668,
            "second": 158.94616666666667,
            "total": 161.24616666666668
          }
        },
        "spread": {
          "start": 165.34554166666666,
          "end": 180.98154166666666,
          "marks": {}
        }
      },
      "params": {
        "allowTrial": true
      },
      "end": 181.44425
    },
    {
      "key": "scope",
      "chapter": 6,
      "title": "From length to timing",
      "start": 181.44425,
      "cues": {
        "limit": {
          "start": 183.67350000000002,
          "end": 201.2062083333333,
          "marks": {
            "wires": 187.14195833333335,
            "load": 190.300125,
            "launch": 191.77870833333333,
            "late": 194.54120833333334
          }
        },
        "lab": {
          "start": 202.77658333333335,
          "end": 210.42179166666668,
          "marks": {}
        }
      },
      "params": {
        "allowTrial": true
      },
      "end": 210.88129166666667
    }
  ],
  "chapters": [
    {
      "id": 1,
      "title": "From placement to a tree"
    },
    {
      "id": 2,
      "title": "Split by rank"
    },
    {
      "id": 3,
      "title": "Connect the group means"
    },
    {
      "id": 4,
      "title": "Alternate the axis"
    },
    {
      "id": 5,
      "title": "Add up each path"
    },
    {
      "id": 6,
      "title": "From length to timing"
    }
  ],
  "captions": [
    {
      "id": "placement-1",
      "start": 0.039999999999999994,
      "end": 2.8275,
      "text": "Four clock sinks are waiting for the same signal."
    },
    {
      "id": "placement-2",
      "start": 3.1925,
      "end": 7.029999999999999,
      "text": "If the clock starts at one root, which sinks should share a branch?"
    },
    {
      "id": "job-1",
      "start": 7.406041666666667,
      "end": 12.031041666666667,
      "text": "The Method of Means and Medians, or MMM, answers that in two steps."
    },
    {
      "id": "job-2",
      "start": 12.409458333333333,
      "end": 14.634458333333335,
      "text": "The median tells us who goes together."
    },
    {
      "id": "job-3",
      "start": 15.009958333333332,
      "end": 17.747458333333334,
      "text": "The mean tells us where to put each branch point."
    },
    {
      "id": "job-4",
      "start": 18.112458333333333,
      "end": 19.862458333333333,
      "text": "Repeat inside each group."
    },
    {
      "id": "project-1",
      "start": 20.37395833333333,
      "end": 22.38645833333333,
      "text": "Start with the x coordinates."
    },
    {
      "id": "project-2",
      "start": 22.76225,
      "end": 25.71225,
      "text": "Project all four sinks onto the x axis."
    },
    {
      "id": "project-3",
      "start": 26.080416666666665,
      "end": 30.042916666666663,
      "text": "Read them from left to right: A, B, C, D."
    },
    {
      "id": "cut-1",
      "start": 30.407916666666665,
      "end": 32.54541666666667,
      "text": "Split between the two middle ranks."
    },
    {
      "id": "cut-2",
      "start": 32.91958333333334,
      "end": 34.50708333333334,
      "text": "That is the median split."
    },
    {
      "id": "cut-3",
      "start": 34.873583333333336,
      "end": 38.19858333333333,
      "text": "The line goes at seven, halfway between four and ten."
    },
    {
      "id": "cut-4",
      "start": 38.576541666666664,
      "end": 42.93904166666667,
      "text": "Each side has two sinks, so one more split per side reaches the leaves."
    },
    {
      "id": "cut-5",
      "start": 43.319500000000005,
      "end": 46.557,
      "text": "Halving keeps this binary tree as shallow as possible."
    },
    {
      "id": "rank-1",
      "start": 46.922,
      "end": 48.9595,
      "text": "Group membership comes from rank."
    },
    {
      "id": "rank-2",
      "start": 49.32450000000001,
      "end": 53.087,
      "text": "When two x coordinates tie, compare their y coordinates."
    },
    {
      "id": "rank-3",
      "start": 53.4635,
      "end": 58.626,
      "text": "In this example, C is lower than B, so C ranks first between the tied sinks."
    },
    {
      "id": "rank-4",
      "start": 58.99816666666667,
      "end": 60.760666666666665,
      "text": "They land in different groups."
    },
    {
      "id": "means-1",
      "start": 61.26141666666667,
      "end": 64.48641666666667,
      "text": "Now average x and y separately within each group."
    },
    {
      "id": "means-2",
      "start": 64.86220833333334,
      "end": 67.44970833333333,
      "text": "The left group mean is at three, four."
    },
    {
      "id": "means-3",
      "start": 67.85541666666667,
      "end": 70.73041666666667,
      "text": "The right group mean is at thirteen, six."
    },
    {
      "id": "means-4",
      "start": 71.10670833333334,
      "end": 74.55670833333335,
      "text": "Average all four sinks and the root is at eight, five."
    },
    {
      "id": "midpoint-1",
      "start": 74.94333333333334,
      "end": 78.31833333333334,
      "text": "Why is the root exactly halfway between the group means?"
    },
    {
      "id": "midpoint-2",
      "start": 78.68620833333334,
      "end": 82.89870833333333,
      "text": "The groups have the same number of sinks, so their means carry equal weight."
    },
    {
      "id": "midpoint-3",
      "start": 83.26370833333334,
      "end": 86.82620833333334,
      "text": "With unequal groups, the root shifts toward the larger one."
    },
    {
      "id": "top-1",
      "start": 87.19579166666668,
      "end": 92.32079166666668,
      "text": "From the root, move five units horizontally and one unit vertically on each side."
    },
    {
      "id": "top-2",
      "start": 92.68579166666666,
      "end": 96.26079166666666,
      "text": "Add the two pieces and each root edge is six units long."
    },
    {
      "id": "rec-left-1",
      "start": 96.77620833333334,
      "end": 99.42620833333334,
      "text": "The first cut separated left from right."
    },
    {
      "id": "rec-left-2",
      "start": 99.79970833333333,
      "end": 101.86220833333333,
      "text": "Imagine cutting by x again."
    },
    {
      "id": "rec-left-3",
      "start": 102.25141666666666,
      "end": 105.98891666666667,
      "text": "A narrower strip can still contain sinks far apart vertically."
    },
    {
      "id": "rec-left-4",
      "start": 106.38133333333333,
      "end": 109.23133333333334,
      "text": "Switching to y separates those sinks instead."
    },
    {
      "id": "rec-left-5",
      "start": 109.596875,
      "end": 112.759375,
      "text": "Alternating axes addresses both dimensions."
    },
    {
      "id": "rec-left-6",
      "start": 113.13420833333333,
      "end": 115.03420833333334,
      "text": "Split the left group by y."
    },
    {
      "id": "rec-left-7",
      "start": 115.42633333333333,
      "end": 117.77633333333334,
      "text": "A group of one uses the sink itself."
    },
    {
      "id": "rec-left-8",
      "start": 118.15229166666666,
      "end": 120.03979166666666,
      "text": "Each new edge has length three."
    },
    {
      "id": "rec-right-1",
      "start": 120.40479166666667,
      "end": 123.15479166666667,
      "text": "The right group uses its own y coordinates."
    },
    {
      "id": "rec-right-2",
      "start": 123.524375,
      "end": 127.66187500000001,
      "text": "These two sinks are farther apart, and each new edge has length six."
    },
    {
      "id": "rec-right-3",
      "start": 128.03358333333333,
      "end": 130.12108333333333,
      "text": "Every group is down to one sink."
    },
    {
      "id": "rec-right-4",
      "start": 130.4860833333333,
      "end": 132.08608333333333,
      "text": "The recursion stops here."
    },
    {
      "id": "predict-1",
      "start": 132.46966666666665,
      "end": 133.33216666666667,
      "text": "Pause here."
    },
    {
      "id": "predict-2",
      "start": 133.71625000000003,
      "end": 135.92875,
      "text": "Both root edges have length six."
    },
    {
      "id": "predict-3",
      "start": 136.29808333333332,
      "end": 139.6230833333333,
      "text": "Now follow the full paths from the root to A and to D."
    },
    {
      "id": "predict-4",
      "start": 139.98808333333332,
      "end": 142.17558333333332,
      "text": "Will the two paths have the same length?"
    },
    {
      "id": "walk-a-1",
      "start": 142.67058333333333,
      "end": 145.43308333333331,
      "text": "Follow the blue path from the root to sink A."
    },
    {
      "id": "walk-a-2",
      "start": 145.80491666666668,
      "end": 147.54241666666667,
      "text": "The first edge adds six."
    },
    {
      "id": "walk-a-3",
      "start": 147.91283333333334,
      "end": 150.77533333333335,
      "text": "The second adds three, so the total is nine."
    },
    {
      "id": "walk-a-4",
      "start": 151.16287499999999,
      "end": 153.437875,
      "text": "The path to B also totals nine."
    },
    {
      "id": "walk-d-1",
      "start": 153.83441666666667,
      "end": 156.17191666666668,
      "text": "Now take the orange path to sink D."
    },
    {
      "id": "walk-d-2",
      "start": 156.53691666666668,
      "end": 158.57441666666668,
      "text": "The first edge still adds six."
    },
    {
      "id": "walk-d-3",
      "start": 158.94616666666667,
      "end": 162.4836666666667,
      "text": "The next edge adds another six, so the total is twelve."
    },
    {
      "id": "walk-d-4",
      "start": 162.87279166666667,
      "end": 164.9727916666667,
      "text": "The path to C has the same length."
    },
    {
      "id": "spread-1",
      "start": 165.34554166666666,
      "end": 167.85804166666668,
      "text": "Twelve minus nine gives a spread of three."
    },
    {
      "id": "spread-2",
      "start": 168.22304166666666,
      "end": 172.13554166666665,
      "text": "Equal-sized splits balance the two edges from a single parent."
    },
    {
      "id": "spread-3",
      "start": 172.50054166666666,
      "end": 177.21304166666667,
      "text": "One subtree can still have tightly clustered sinks while another covers more ground."
    },
    {
      "id": "spread-4",
      "start": 177.58154166666665,
      "end": 180.98154166666666,
      "text": "Those different contributions add up along the full paths."
    },
    {
      "id": "limit-1",
      "start": 181.48425000000003,
      "end": 183.29675000000003,
      "text": "We just measured path length."
    },
    {
      "id": "limit-2",
      "start": 183.67350000000002,
      "end": 186.3985,
      "text": "Clock skew compares signal arrival times."
    },
    {
      "id": "limit-3",
      "start": 186.77945833333334,
      "end": 188.80445833333334,
      "text": "Here are two equal-length wires."
    },
    {
      "id": "limit-4",
      "start": 189.175125,
      "end": 191.287625,
      "text": "Give the lower branch a larger load."
    },
    {
      "id": "limit-5",
      "start": 191.65370833333333,
      "end": 196.95370833333334,
      "text": "The input switches at the same time, and the lower arrival edge is later in this illustration."
    },
    {
      "id": "limit-6",
      "start": 197.31870833333332,
      "end": 201.2062083333333,
      "text": "Real delay estimates need the loads, wiring, and buffers."
    },
    {
      "id": "lab-1",
      "start": 201.57658333333333,
      "end": 203.92658333333335,
      "text": "In the lab, just one sink moves."
    },
    {
      "id": "lab-2",
      "start": 204.30629166666668,
      "end": 206.94379166666667,
      "text": "Find the layer where the extra length appears."
    },
    {
      "id": "lab-3",
      "start": 207.32179166666666,
      "end": 210.42179166666668,
      "text": "Then find a nearby position that meets both limits."
    }
  ],
  "ui": {
    "play": "Play",
    "pause": "Pause",
    "holdPlay": "Pause timer",
    "mute": "Mute",
    "unmute": "Unmute",
    "trialIdle": "",
    "playFail": "Playback could not start. Try pressing Play again.",
    "audioError": "The audio track could not load. Check that the local lesson server is running.",
    "question": {
      "held": "Timer paused",
      "seekNote": "Seek complete",
      "thinking": "s until reveal",
      "explanationPrefix": "Continuing in ",
      "explanationSuffix": " s"
    }
  }
};
