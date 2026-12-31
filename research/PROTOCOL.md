# DC-02 · Evaluation plan

Frozen locally before running DC-02. This is an exploratory internal protocol, not a registered study. DC-01 exposed all channels and evaluated regime identity. Here every detector receives **Y alone**. The unit of replication is an entire training seed. No threshold, feature or sensor selection using test scores.

## Primary question

Does switching during self-supervised pretraining improve online event F1 on unseen abrupt changes compared with equal-budget static pretraining?

- Eight paired seeds. Each seed gets 96 independent 192-step GP paths, each used in three cyclic graph assignments. Static, Markov (4% hazard) and policy-offset arms see exactly the same one-time labeled multisets. The policy is the existing Q learner, trained separately. Its graph choice rotates assignments, so this tests a policy-driven switch schedule, not control quality.
- Identical small causal convolutional encoders trained by next-step regression for six passes. Freeze the encoder. Fit a ridge readout on separate labeled path sets per task, with positive labels during steps 0 through 7 after a change. Include random frozen weights and a classical two-window mean contrast. No access to t, regime, graph parameters or future samples.
- 64 probe-fit and 24 validation traces per task. Pick a threshold for each method on validation F1 only. Suppress repeat alarms for eight steps and exclude the first 24 points. Freeze thresholds under shift. Test on 64 fresh paths per condition. Share all examples across arms within seed.
- Primary metric is pooled event F1 within each seed. Match alarms chronologically to the oldest unmatched change in [alarm−7, alarm], one-to-one. Early alarms count as false positives. Report precision, recall, matched delay and false alarms per 1,000 monitored steps. Report the paired mean F1 difference and 95% t interval across seeds. Secondary analyses are descriptive.
- Challenges include 16-step gradual transitions (start is the event), threefold noise, perturbed structural weights, and no changes. Vary event times and graph order. Use a separate null to measure spurious triggers. An alarm is a detection, not identification of a specific graph.

## Dynamical system transfer

Independently generate a noisy supercritical pitchfork dx = (μx − x³)dt + σdW, Euler step 0.2. Sweep μ from negative to positive through zero at a randomized time. Detect the **known deterministic stability boundary**, not the later stochastic escape. Fit and validate a separate probe using a 24-step window of positive labels, 24-step suppression and σ = 0.08. Test base, slower sweep, larger diffusion and stationary subcritical nulls. Include nulls in validation for both tasks. Report recall, false alarms, conditional delay and event F1. A single finite noisy trajectory does not prove a thermodynamic phase transition.

## External checks

Apply frozen abrupt-event detectors directly to standardized annual Nile flows, using only the initial 24 observations to calibrate scale. Report all alarm years against a historical reference near 1898. No tuning or pooled significance from this record. For UCR, preserve official train/test partitions, fit a separate random forest to frozen features per dataset, report dataset-level accuracy and an unweighted mean. A paper-matched result requires the published encoder, pretraining recipe, corpus sizes and all 128 splits.

### Transfer pilot · specified after detection, before classification

GunPoint, Coffee and ECG200 are small fixed-length datasets available here. Use native sample order, per-example z normalization, 8 equal temporal bins of mean and standard deviation per frozen channel, 200-tree random forests with scikit-learn defaults and paired seeds 0–7. Include raw normalized samples. Report each dataset and the equal-weight three-dataset mean, without test selection. The eight forests reuse the same test records. These are descriptive results.
