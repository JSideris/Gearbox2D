# Kinematic Restitution Balancing

Joshua Sideris, Gearbox2D 1.0.0 candidate, December 2026

See REPRODUCTION.md for the exact engine revision, environment, scene definitions and capture commands. The capture directory supplies the study programs to overlay on that checkout. Listings are abbreviated pseudocode. The production implementation is in the referenced engine.

From the extracted archive run `python3 capture/check-results.py data` for sample checks and numerical summaries. Run each Python script under plots with Matplotlib installed to redraw the figures. The archive separates the matched runs into data/dataset-a and the browser comparison into data/dataset-b. Controls, dataset-c and timing use the repository layout.

The floor result includes small overshoots. The enclosure plot averages the enabled trace and marks escape time separately from measured values. The loaded stack exceeds release energy in both builds. See the paper for interpretation.
