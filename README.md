# Dynamic CauKer

An interactive laboratory for time-varying structural causal models, regime identification and reinforcement learning. Generate paired trajectories, edit the mechanisms that produced them, and examine what a classifier learns around structural breaks.

**Start locally** — Open [public/index.html](public/index.html) in a browser. All computation runs on your CPU. No server, package installation, API keys or GPU required.

## Stationary joinings

[Study → Joinings](public/index.html#joinings) · [DC-05 derivation, experiments and limits](research/DC05.md)

Two processes can look identical at every snapshot while switching at radically different rates. Select two jump rates, inspect the transition matrices and replay both processes with shared GP inputs. For binary chains switching at 10% and 90%, the best stationary online pairing disagrees 44.44% of the time. A two-step bridge reaches the stationary optimum of 40% using lookahead. Explore where the proof applies and where only bounds are available.

## Transport across trajectories

[Study → Transport](public/index.html#transport) · [DC-04 derivation and benchmark](research/DC04.md)

Compare three paths with identical snapshot distributions. Change the observation window and inspect all six possible assignments. A fixed relabeling has zero optimal path cost. A mid-window switch can preserve every snapshot and still alter the distribution of whole paths. A separate rolling Wasserstein detector scored 0.357 abrupt F1 versus 0.385 for mean contrast.

## Early warning and observability

[DC-03 protocol, derivation and results](research/DC03.md)

**Study → Early warning** measures whether the first alarm anticipates a change in stability. Compare score traces, null controls and warning budgets on noisy pitchfork and Hopf systems. With a 10% nominal false-alarm budget, Markov pretraining warned on 6.45% of base paths. Doubling noise triggered alarms on 97.51% of stable controls.

**Study → Observability** lets you vary switching and sensor noise on a shared trajectory. Compare an exact one-step classifier with the Bayesian filter and explore when observing an entire output history conveys no regime information.

## Output-only detection and real transfer

[Read the DC-02 research report](research/REPORT.md) · [Evaluation protocol](research/PROTOCOL.md)

Open **Study → Event detection** for paired event scores, replay plots and null controls. **Study → UCR transfer** compares raw samples and four frozen encoders on three official classification datasets. **Identification** retains the original five-channel experiments.

Markov pretraining reached 0.381 abrupt event F1 versus 0.403 for a two-window contrast. Its 93.53% mean UCR pilot accuracy was close to 93.56% with random frozen features. The full 128-dataset Mantis comparison remains open.

## How to explore

| Workspace | Experiment |
| --- | --- |
| Generator | Drag the time cursor across A → B → C. Inspect the dashed fixed-A trajectory. Click a graph node, change its activation or set an incoming weight to zero. The same random seed preserves the exogenous draws. |
| Controller | Change the target or switching cost. Compare the immediate reward for each action with the learned Q-values. Send the greedy policy to the generator. |
| Training | Fit a small neural regime classifier. Change the generator, keep the hidden width and context length, then fine-tune. Export weights and epoch history before closing the tab. |
| Inference | Evaluate the current model on another trajectory. Inspect class probabilities, the confusion matrix and accuracy near switches. |
| Phase map | Fit 49 controllers. Select a cell to replay it and inspect how cost and target affect switching, reward and departure from graph A. |
| Study | Inspect frozen paired CPU experiments, including null results, and export seed-level scores. |

## Research question

Does exposing a learner to switches help if its training examples are otherwise exactly the same?

For each latent GP draw, generate three copies with identical exogenous shocks. Let g(t) be a Markov chain on three graphs. At time t, copy k uses graph (k + g(t)) mod 3. The static arm sets g(t) = 0. Each time slice therefore contains each graph exactly once in both arms. A permutation changes histories while preserving the **entire multiset of instantaneous labeled observations**.

Both arms use the same initialization, canonical sample order, shuffle stream, SGD budget and test trajectories. With one step of context the input matrices coincide after sorting, so the updates coincide as well. The script checks this negative control on the first seed. With a 16-step trailing window, the comparison tests the value of matching the training history distribution.

### Exploratory synthetic results

Mean accuracy across 20 paired seeds. Training switch probabilities are 0 and 0.04. Early denotes the first eight timestamps starting at a graph change. Each timestamp counts once even when changes are close together.

| Test switch probability | Evaluation | Static | Switching | Paired gain in percentage points ± 95% half-width |
| ---: | --- | ---: | ---: | ---: |
| 0 | All | 96.24% | 95.98% | −0.27 ± 1.13 |
| 0.015 | All | 91.05% | 94.78% | +3.73 ± 1.17 |
| 0.04 | All | 85.21% | 93.21% | +8.00 ± 1.43 |
| 0.04 | Early | 62.80% | 87.56% | +24.76 ± 3.01 |
| 0.12 | All | 78.37% | 91.81% | +13.44 ± 1.54 |

The intervals use Student's t with 19 degrees of freedom on paired run differences. They are descriptive, without correction for multiple comparisons. Time steps within a path are dependent. The uncertainty reflects seeds for one fixed graph family.

### Controller ablation

The agent observes the previous action and the signs of both GP roots. It chooses a graph before seeing the current downstream noise. Its reward is minus absolute tracking error minus a cost for switching. The GP history is partially observed. The three actions change the current output and future switching costs, while the root process remains exogenous.

Across 20 training seeds with eight unseen evaluation paths each, mean reward per step was −0.4904 for Q-learning, −0.4970 for immediate-reward learning and −0.9110 for the best fixed graph by average reward. The paired advantage over immediate-reward learning was **0.0066 ± 0.0234**. These runs provide no clear evidence for an advantage from discounting future rewards. The phase map is a finite sensitivity sweep. Its boundaries can reflect discretization or sampling variation.

## Reproduce

Use Node.js 22. The simulation engine is shared by the UI and the experiment scripts.

~~~sh
node test.js
node study.js
node control.js
node smoke.js
~~~

The first command checks seeded sampling, graph propagation, causal windows and classifier outputs. The next two regenerate public/results.js and public/control.js. The last creates check.html. Open it locally to run the browser workflow and check for PASS in the tab title.

## Model and scope

- Two independent Gaussian processes use a common RBF, periodic, sum or product covariance, opposite linear means and Cholesky sampling with diagonal jitter.
- Each of three editable DAGs has two hidden channels and one output. Structural functions combine parents, apply an activation, then add independent Gaussian noise. Schedule blending interpolates mechanisms node by node. The classifier target is the incoming graph during blends.
- The classifier sees the two roots, two intermediate channels and output, four interactions, trailing means of those nine features and a bias. The hidden layer uses tanh. The softmax output estimates regime probabilities. Observing intermediate channels makes this an easier task than recovering mechanisms from output alone.
- The interactive training panel uses individual paths. The matched triplet design is specific to study.js. For independent evaluation, keep test seeds outside classifier training and validation ranges and the policy training range (policy seed + 1 through policy seed + episodes).
- Session weights are held in memory. The JSON exports are snapshots for offline analysis. No data leaves the browser during simulation.

## Relation to CauKer

Inspired by Xie et al., [CauKer: Classification Time Series Foundation Models Can Be Pretrained on Synthetic Data](https://proceedings.iclr.cc/paper_files/paper/2026/hash/702b67152ec4435795f681865b67999c-Abstract-Conference.html), ICLR 2026. This independent implementation uses a constrained, editable kernel and activation bank. Regime switching, policy control and the matched-history study are extensions.

The study evaluates synthetic regime recovery. A paper-level comparison requires reproducing the authors’ pretraining and downstream evaluation under equal budgets, including real data, held-out graph families, observation restrictions and model selection on separate validation splits. Novelty and benchmark superiority remain open questions.

## Deployment

Use the repository root as a static Vercel project. Only public/ is served. There are no runtime dependencies.
