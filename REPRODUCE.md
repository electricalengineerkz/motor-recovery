# Reproduce the motor recovery experiments

[Overview](README.md) · [По-русски](REPRODUCE.ru.md)

## Try the experiment

Extract the archive and open **Motor_Recovery_Paired.html** in a browser with JavaScript enabled. The simulator runs offline. Its controls are in Russian. The vertical line marks the moment motor B reconnects. Each preset starts with the check set to one second after reconnection.

| Control | What to look for |
|---|---|
| Пауза 0,40 с | The slower shaft runs at 97.39% of synchronous speed after two sags and 29.70% after the early long sag. |
| Пауза 1,04 с | The result reverses. The corresponding speeds are 90.10% and 97.06%. |
| Начало длинного провала | After choosing the 1.04 s gap, set this control to 20%, then 30%. Only the start time of the single sag changes. Both profiles still reconnect B at 1.56 s. |
| Добавить провал | Compare a single short sag with two. This doubles the time at reduced source voltage. |
| Скрытая инерция | The electrical traces match until B returns. At one second only the case with lower inertia passes. Select 1.6 seconds and both pass. These checks cannot pinpoint when the shafts crossed the threshold. |
| Траектории двух опытов · CSV / График · SVG | Export both trajectories or save the graph. Times are relative to B’s disconnection. Rows on both sides of a switching event can share a timestamp. |
| Повторить 20 250 опытов | Run the original grid with a 1 ms step and a 1 s check. This batch always uses the early long sag. Select Три режима · CSV to export. |

The figures folder contains the three monochrome figures used in the paper.

## Check the supplied results

From the extracted project root, run these commands in Python 3.12. They use only the standard library. Keep assertions enabled.

~~~sh
python reproduction/verify.py reproduction/results
python appendix/check.py appendix/shift.csv appendix/fine.csv appendix/baseline.csv
~~~

The second command prints the figures in appendix/report.json. Each row of shift.csv holds the network reactance, short sag duration in ms, source level, gap in ms, inertia constant in seconds, reconnection time in ms and B’s speed before reconnection. The last twelve fields give the slower shaft’s speed after one second. Column min_j uses a single sag starting at j/10 of the gap. Column min_D uses two short sags. Speeds are fractions of synchronous speed.

## Repeat the calculations

Use Node.js 24, Python 3.12 and NumPy 2.3.5. Install NumPy in your Python environment with `python -m pip install -r reproduction/requirements.txt`. Start in the project root. These commands write to new directories. The Python timing test uses the bundled results as a reference.

~~~sh
cd reproduction
node study.js run
python contrast.py run
python audit.py run
python verify.py run
node test_ui.js ../Motor_Recovery_Paired.html run
python check_timing.py run1 1
python check_timing.py run05 0.5
python step_compare.py run1 run05
node check_cross.js run1 1
node shifts_ui.js
cd ..
~~~

To reproduce the eleven placements with a C++17 compiler on Linux, run the following from the project root. The program integrates both shafts with fourth-order Runge–Kutta and compares B’s coast-down with the analytic solution.

~~~sh
cd appendix
g++ -O3 -std=c++17 shift.cpp -o shift
./shift 1 > trial.csv
./shift 2 > trial_fine.csv
python check.py trial.csv trial_fine.csv baseline.csv
~~~

## Reading the tables

- In reproduction/results, paired.csv compares one short sag with two. joined.csv uses one early long sag. Match the first five columns. Pass means both shaft speeds are at least 0.94 at the check.
- In reproduction/supplement, E, M and L denote a long sag beginning at zero, half the gap and the full gap. D denotes two short sags. The initial E in a column name means early. In circuit equations E denotes source voltage.
- The midpoints, load15 and stiff tables change the sampling grid, the load exponent and the supply impedance, respectively. These tests cover only three single-sag positions.
- The 81,000 outcomes in the C++ check include 27,000 already represented in the four-profile study. The checks overlap. Do not sum them as independent trials.

AI generated the code, calculations and draft. AI also helped edit the text. All data are synthetic. No plant measurements, equipment tests or external peer review were used. The results cannot establish safe restart conditions.
