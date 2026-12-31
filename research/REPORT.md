# Does changing the graph improve time-series representations?

**DC-02 · Exploratory CPU benchmark**
[Evaluation protocol](PROTOCOL.md) · [Experiment runner](run.py) · [Detection scores](../public/dc02.js) · [UCR scores](../public/transfer.js)

## Finding

Switches during pretraining did not produce a clear improvement in output-only detection. With eight paired seeds the Markov-minus-static difference in abrupt event F1 was +0.0194 (95% interval −0.0281 to +0.0669). Neither method surpassed the two-window mean contrast on this endpoint. The result leaves room for a small benefit or harm.

The earlier DC-01 experiment asked a different question. It provided all five channels and supervised graph identity. DC-02 exposes only the scalar output and requires an alarm at the right time. Those two changes are confounded across studies. Their separate effects remain unknown.

## Experimental design

Commit 5347d76 fixed the detection protocol and commit 1238032 fixed the transfer readout. These are local records, without external preregistration. Eight paired seeds share initialization, input draws, minibatch ordering and downstream splits. Each trajectory triplet uses every graph once per time step. Rotating the assignment preserves all instantaneous observations while changing lag structure. The policy arm uses a Q-learned offset shared across a triplet. This is a data generator experiment, not an evaluation of tracking reward.

The small network uses four causal dilated convolutions with 12 channels, width 3, dilations 1, 2, 4, 8 and SiLU. Its receptive field is 31 samples. A linear prediction head is discarded after six epochs of Adam at 0.004 with batch size 32. A ridge probe learns from 64 labeled trajectories per task, with threshold chosen on 24 separate validation paths including six nulls. The contrast score is the absolute difference between adjacent eight-step means. It receives the same validation threshold search. Random freezes the identical architecture at initialization.

## Online detection

Mean event F1 on 64 new trajectories per seed and condition. The first 24 samples are excluded. Matching allows a delay of 0–7 steps for graph changes and 0–23 for the pitchfork. Each alarm and each event receive credit at most once. The two tasks have different tolerances and event rates.

| Condition | Contrast | Random | Static | Markov | Policy |
| --- | ---: | ---: | ---: | ---: | ---: |
| Abrupt | .403 | .243 | .361 | .381 | .361 |
| Gradual | .060 | .122 | .111 | .096 | .118 |
| Higher noise | .352 | .183 | .321 | .320 | .316 |
| Shifted weights | .342 | .228 | .318 | .328 | .321 |
| Pitchfork | .278 | .303 | .228 | .251 | .247 |
| Slow sweep | .203 | .260 | .213 | .219 | .227 |
| Larger diffusion | .253 | .294 | .224 | .231 | .242 |

**Speed versus reliability.** On abrupt changes, Markov detected 37.3% of events with a mean delay of 1.96 steps among hits. Contrast detected 36.6% with delay 4.65. These conditional delays can favor methods that miss difficult events. On fixed graphs the respective false alarm rates were 5.93 and 5.56 per 1,000 monitored steps. Gradual changes are especially hard because the scoring window covers only half the blend.

**Stability boundary.** For the deterministic drift μx − x³ the derivative at zero is μ. Stability changes at zero and two stable nonzero equilibria emerge for positive μ. Noise and finite sweep speed separate that boundary from visible departure. Markov recall was 45.9% and precision 18.6%. On subcritical nulls Markov raised 25.76 alarms per 1,000 steps versus 15.49 for Contrast. Random produced the highest pitchfork F1 but 38.28 false alarms per 1,000 null steps. The metric can reward frequent guessing. No evidence here establishes early warning or universal critical behavior.

**Nile case study.** The [public-domain annual flow record](https://www.statsmodels.org/stable/datasets/generated/nile.html) has a historical change near 1898. An approximate date and a single trace do not support an accuracy estimate. Several alarms precede the marker, and many later alarms occur. All alarm years are available under Study → Event detection → Nile.

## Real classification transfer

A frozen encoder feeds a random forest on official train/test partitions. Each cell averages eight runs on the same test examples. The macro average weights datasets equally.

| Dataset | Train / test | Raw | Random | Static | Markov | Policy |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| GunPoint | 50 / 150 | 92.50 | 94.67 | 92.75 | 93.58 | 93.92 |
| Coffee | 28 / 28 | 99.11 | 97.77 | 97.77 | 97.77 | 97.32 |
| ECG200 | 100 / 100 | 81.00 | 88.25 | 88.75 | 89.25 | 89.00 |
| Mean (%) | | 90.87 | 93.56 | 93.09 | 93.53 | 93.41 |

The small convenience sample and near-tie with random features leave the value of pretraining unresolved. Neither these scores nor the static arm reproduce the paper. No UCR test labels enter pretraining, feature fitting or hyperparameter selection.

## Moving to a foundation-model experiment

1. Pin the [authors' generator](https://github.com/ShifengXIE/CauKer), [Mantis](https://github.com/vfeofanov/Mantis) and [ICLR protocol](https://proceedings.iclr.cc/paper_files/paper/2026/file/702b67152ec4435795f681865b67999c-Paper-Conference.pdf). Resolve augmentation, preprocessing, RF settings and checkpoint selection against the reference implementation. Reproduce the main Mantis comparison of 78.55% before claiming gains. Document run-to-run variance and any deviations.
2. Use official static CauKer, a static version of the extended generator, Markov switching and policy switching. Match the 100,000-series budget, lengths, kernel and activation banks, graph distributions, encoder size, optimizer steps and contrastive views. Keep all descendants of each latent draw in the same split. Avoid treating paired siblings as negatives in a contrastive batch. Log generator compute separately.
3. At length 512, raw float32 observations take about 205 MB per corpus, excluding metadata, views and checkpoints. At 100 epochs each arm processes 10 million series per seed before augmentation. Profile a small run on authorized hardware to measure peak memory and throughput. Estimate total hours from measured examples per second times the number of arms and seeds. No GPU runtime estimate is established by this CPU experiment.
4. Freeze the encoder, fit a training-only forest for each of the 128 official UCR partitions, and verify missing values and variable-length handling. Compare accuracy differences paired by dataset across at least five pretraining seeds. Report mean, median, wins/ties/losses, a dataset-cluster bootstrap interval and corrected secondary comparisons. Treat these three pilot datasets as previously inspected and report a separate untouched-subset sensitivity analysis.
5. For detection, select thresholds at equal false-alarm budgets on independent null validation records. Report recall-delay curves, intervals by trajectory, censored detection time, and pre-boundary warning precision separately. Include an innovation detector, online Bayesian change-point detection, a temporal model trained from scratch and multiple held-out dynamical families. Test whether the lag benefit survives missing channels independently of detection versus classification.

## Reproduction

From the repository root, use Node 22 and Python 3.11 with the pinned packages. No GPU is needed. Download and unzip [GunPoint](https://www.timeseriesclassification.com/description.php?Dataset=GunPoint), [Coffee](https://www.timeseriesclassification.com/description.php?Dataset=Coffee) and [ECG200](https://www.timeseriesclassification.com/description.php?Dataset=ECG200) under one directory. Each dataset folder contains its corresponding TRAIN and TEST text files. Split SHA-256 digests are stored in transfer.js. The downloaded datasets remain outside the repository.

~~~sh
python3.11 -m venv .venv
.venv/bin/python -m pip install -r research/requirements.txt
.venv/bin/python research/test_metrics.py
.venv/bin/python research/run.py
.venv/bin/python research/ucr.py "$HOME/Downloads"
node research/test_views.js
node test.js
~~~

The runner regenerates local weights and static score files. Open public/index.html#benchmark. Browser controls inspect saved outputs. They do not retrain the Python encoders.
