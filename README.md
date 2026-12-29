# Induction motor recovery after voltage sags

**[Run the simulator](https://electricalengineerkz.github.io/motor-recovery/)** · [Русская версия](README.ru.md) · [Reproduce the study](REPRODUCE.md)

[Research paper (Russian)](docs/Motor_Recovery_Study_RU.docx) · [Technical appendices (Russian)](docs/Motor_Recovery_Appendices_RU.docx)

Can a single long voltage sag replace two shorter ones? Compare the two cases below. They have the same total sag duration, but changing the gap reverses which profile meets the speed criterion.

| Gap between sags | Two short sags | One early long sag | Motor B reconnects |
|:--|--:|--:|--:|
| [0.40 s](https://electricalengineerkz.github.io/motor-recovery/#short) | **97.39%** | 29.70% | 0.92 s |
| [1.04 s](https://electricalengineerkz.github.io/motor-recovery/#long) | 90.10% | **97.06%** | 1.56 s |

Each percentage is the speed of the slower motor relative to synchronous speed, calculated exactly one second after B reconnects. Both shafts must be at or above 94% at that instant. The comparison holds B’s reconnection time fixed **within each row**. The two rows use different gaps and therefore different coasting times.

![Slower motor speed versus the gap between two voltage sags](figures/figure2-en.png)

[Data for the plot](reproduction/results/figure.csv) · [Model and source code](Motor_Recovery_Paired.html)

## Try it in a minute

The simulator has Russian controls. It runs entirely in your browser. For offline use, download [the standalone HTML file](Motor_Recovery_Paired.html) and open it with JavaScript enabled.

1. Choose **Пауза 1,04 с**. Move **Начало длинного провала** from 20% to 30% of the gap. The slower shaft drops from 95.78% to 67.84% in the single-sag run. B reconnects at 1.56 s in both runs.
2. Open [Hidden inertia](https://electricalengineerkz.github.io/motor-recovery/#inertia) (**Скрытая инерция**). Voltage and current traces coincide until B reconnects. Only the lower-inertia case passes at 1 s. At 1.6 s both pass.
3. Save both trajectories with **Траектории двух опытов · CSV** or export the plot with **График · SVG**.

## What the grid shows

Motor A stays connected. Motor B coasts under load from time zero until its scheduled return. Each short sag lasts `d` seconds and the gap lasts `g` seconds. The continuous sag lasts `2d`. B returns at `2d + g + 0.08` seconds for every profile in a pair.

- In **2,109 of 6,750** parameter sets, the outcome changed when the start of the continuous sag moved across eleven positions.
- In **464 other sets**, both motors met the criterion after two short sags and missed it at every tested placement of the single sag. In 408 of those sets the distinction held at every threshold from 92% to 96%.
- With lower supply impedance, all four profiles tested in that series passed in every set. The effect depends on the network.

[Eleven-start results](appendix/report.json) · [Sensitivity tests](reproduction/supplement/step_check.json)

## Check the results

Run these commands from the repository root with Python 3.12. They use only the standard library.

~~~sh
python reproduction/verify.py reproduction/results
python appendix/check.py appendix/shift.csv appendix/fine.csv appendix/baseline.csv
~~~

The first command should print `PASS`. Compare the second output with [report.json](appendix/report.json). The [reproduction guide](REPRODUCE.md) covers the JavaScript simulator, Python reference solver and C++ comparison.

## Scope and provenance

This educational model uses synthetic data. The speed threshold is a rule for comparing cases. It cannot establish a safe restart setting. The model omits switching transients, residual flux, heating and protection logic. No plant measurements or laboratory validation were used.

The numerical checks compare implementations of the same model. The study has not undergone external peer review.
