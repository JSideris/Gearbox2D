# Kinematic Restitution Balancing (KRB)

Joshua Sideris · Revised December 4, 2026 · Gearbox2D 1.0.0 candidate

Kinematic Restitution Balancing (KRB) adjusts restitution and distance-joint bias during sequential-impulse constraint setup. It subtracts a known force increment and predicts the gravitational work of stabilization. In a 600 s elastic floor test, enabling KRB changes the final mechanical energy ratio from 6.53393 to 1.00990 without adding a solver pass. Individual steps still exceed release energy. We derive the isolated contact model, test coupled constraints, and give two counterexamples that delimit the method.

## Introduction

A ball can return to a higher apex even when restitution is exactly one. Two details of the discrete update matter. A solver that samples closing speed after gravity acts may reflect a whole step of acceleration even when contact occurs earlier. A later geometric repair can also raise the ball while leaving its velocity unchanged. The first effect depends on impact timing. The second depends on actual displacement. Neither has a fixed sign in general.

Sequential impulses [2, 10] allow a local change to the velocity target before iteration. Error feedback [1], separate position correction [3, 4], compliant constraints and temporal stepping [5, 8], and position-based methods [6, 7] address related stabilization problems. KRB retains the existing velocity and position passes. Its contribution is a particular pair of inexpensive target estimates. Geometric integration [9] addresses a broader question of long-term structure preservation. We establish no such invariant here.

## Method

### Component A. Estimate closing speed

Let $\mathbf n$ point from A to B. Let $v_n$ be the relative point velocity of B minus A projected onto that normal, including angular motion. During integration save each body's linear increment $\mathbf f_i=\mathbf a_i\Delta t$ from gravity and applied force before damping. Define

$$
 f_n=(\mathbf f_B-\mathbf f_A)\cdot\mathbf n,\qquad
 u=v_n-f_n,\qquad a_n=f_n/\Delta t.
$$

This changes the target while leaving forces in the simulated velocities. The estimate $u$ omits within-step impact timing, angular acceleration and any intervening changes such as damping. Even in free fall the exact incoming speed depends on when the surfaces meet.

### Component B. Predict work

Consider a single mass moving normally against a fixed support under constant gravity. Moving it outward by $h$ changes potential by $-m a_n h$. For an elastic reflection, balancing that change against normal kinetic energy gives $m(w^2-u^2)/2=m a_n h$. The implemented extension uses relative acceleration and multiplies the corrected speed by restitution $e$,

$$
 w=e\sqrt{\max(0,u^2+2a_n h)}.
$$

A floor reduces launch speed and a ceiling can increase it. Common linear acceleration cancels. For $e<1$ the unclamped change in squared launch speed is scaled by $e^2$. Clamping can exhaust the available speed. Neither case generally pays the full work. A changing normal, external forcing or rotation also breaks the simple gravitational derivation.

### Predicting contact travel

For penetration $d$, slop $s$, correction cap $L$, factor $\beta$ and $N$ position iterations, use the unadjusted launch $b=-eu$,

$$
 h=\min(L,\max(0,d-s-b\Delta t))\,[1-(1-\beta)^N].
$$

The bracket sums repeated fractional corrections of an isolated error. Using $b$ avoids an implicit solve and can underestimate remaining overlap when $w<b$. Caps and neighboring constraints can further change realized travel. A speculative gap has $h=0$. A non-bouncing contact has no launch to reduce.

### Distance joints

For signed length error $C$ (current minus target), set $q=\beta C/\Delta t$. A positive error requests inward travel, hence the opposite work sign. The signed bias added to measured relative speed is

$$
 B=\operatorname{sgn}(q)\sqrt{\max(0,q^2-2a_n\beta C)}-f_n.
$$

Here $\beta C$ estimates bias travel. A velocity target need not produce that displacement. This heuristic permits residual error and does not account for all work done by a swinging joint.

## Implementation

Listings below summarize target construction. The stored linear increment is zero for sleeping or infinite-mass bodies. The contact listing uses $n$ for the normal and $N$ for the iteration count. Production also gates restitution on supported wake and can scale non-bouncing position repair on recent wake. The supplement includes pseudocode and identifies the exact scalar and SIMD implementation revision.
```
forceVn = dot(bodyB.forceVelocity - bodyA.forceVelocity, n)
relativeVn = vn - forceVn
vBounce = -e * relativeVn
shouldBounce = enableRestitution &&
  (relativeVn < -RESTITUTION_THRESHOLD ||
   (depth < 0 && relativeVn < depth / dt))
if (shouldBounce) {
  if (depth > 0) {
    depthAfterVelocity = max(0, (depth - slop) - vBounce * dt)
    cumulativeFactor = 1 - pow(1 - beta, N)
    expectedDisplacement =
      min(depthAfterVelocity, maxPosCorr) * cumulativeFactor
  } else { expectedDisplacement = 0 }
  workTerm = 2 * (forceVn / dt) * expectedDisplacement
  vFinal = e * sqrt(max(0, relativeVn * relativeVn + workTerm))
  bias = (depth < 0) ? -max(vFinal, depth / dt) : -vFinal
} else if (depth < 0) { bias = -depth / dt } else { bias = 0 }
```

```
forceVn = dot(bodyB.forceVelocity - bodyA.forceVelocity, n)
v_bias_ideal = beta * C / dt
expectedDisplacement = v_bias_ideal * dt
workTerm = 2 * (forceVn / dt) * expectedDisplacement
v_bias_sq = v_bias_ideal * v_bias_ideal
v_bias_actual = sqrt(max(0, v_bias_sq - workTerm))
bias = (v_bias_ideal > 0 ? v_bias_actual : -v_bias_actual) - forceVn
```

## Evaluation

We tested the Gearbox2D 1.0.0 candidate using the engine revision identified in the supplement. Dataset A toggles the full KRB compile switch. This comparison cannot separate the two components. Native runs use 60 steps/s, eight velocity and three position iterations, $\beta=0.2$, slop 0.016, elastic contacts, no friction or damping, and sleep disabled. We report translational plus rotational kinetic energy and gravitational potential divided by the initial total. Potential references are fixed within each scene. Changing the reference changes the ratio. Each trajectory is one initial condition. Windows below are disjoint and exclude their right endpoint.

### A. Matched engine runs

[The ablation figure](figures/fig-energy-ablation.png) samples once per second. On the floor, a 1 kg ball drops 9 m under $10$ m/s$^2$. At 600 s the ratio is 1.00990 with KRB and 6.53393 without it. A separate trace of every completed step with KRB spans 0.987655 to 1.01237. Its 60 s means span 0.999901 to 1.000138. The highest sampled center exceeds release by 0.213 mm. Integration phase affects instantaneous energy, so neither the endpoint nor a mean establishes exact conservation.

In the 3 m high enclosure under $400$ m/s$^2$, KRB keeps the ball inside for 600 s. The final ratio is 1.19576. One-second samples span 0.672885 to 1.32679 even though their 60 s means span only 0.989787 to 1.006166. Without KRB the last recorded ratio is 10.4118 at 2 s. Escape occurs at step 161. There is no energy sample at escape and no 600 s endpoint.

The five-ball cradle finishes at 1.05137 with KRB and 1.78196 without it. Both builds retain the engine's suspended-chain transfer rule, which can use a donor speed recorded partway through the step. A single suspended bob with the same release retains only 0.127897 and 0.127893 respectively. A plausible chain total can conceal losses and gains in different operations. These runs do not validate individual impacts or establish the cause of the residual surplus.

### B. Whole engines

At 600 s the floor and cradle ratios respectively are 6.60555 and 0.22065 for Box2D-WASM 7.0.0, 0.37638 and 0.31992 for p2.js 0.7.1, and $-0.00032$ and 0.00007 for Matter.js 0.19.0. Gearbox2D reproduces the enabled endpoints above. The floor reference places zero potential at touching, so residual overlap can give a negative total. For B the native meter excludes rotational kinetic energy. Browser adapters, joint models, defaults, metrics and numerical implementations differ from the native run. A compares the same scenes under the engine switch. B provides context for these scenes.

### C. Eight hours

With KRB enabled we logged every 10 s through 28,800 s. The cradle ends at 1.06281 with samples from 0.940736 to 1.08228. The enclosure ends at 1.05064 with samples from 0.658529 to 1.32679. Its first and last 600 s means are 1.00632 and 0.97564. The supplemental figure averages 60 s for the cradle and 600 s for the enclosure. Sparse periodic samples can miss excursions and alias oscillations. No disabled eight-hour control was run.

### D. Native cost

On an Intel Core i9-9900KF with optimized GCC builds we timed three repeats per scene per build, each with 100 warmup and 1,000 measured steps. Mean microseconds per step across repeats were 26.40 enabled versus 24.77 disabled for the cradle and 294.25 versus 281.72 for the large stack. Individual enabled stack means ranged from 274.76 to 331.70. We ran the enabled build first. These short whole-scene timings include scheduling noise and changes in solver workload. In particular, escape shortens contact processing in the disabled enclosure. We cannot infer isolated arithmetic overhead or browser performance.

## Limits and counterexamples

In a deliberately overlapped control a stationary 1 kg ball begins 60 mm inside a floor under gravity of 10 m/s$^2$, with zero restitution. The first repair raises it by 21.473 mm, as predicted by $(0.060-0.016)(1-0.8^3)$. It ends the step at rest with 0.21473 J more potential energy in both builds. This isolates geometric work in an inconsistent starting configuration.

A second control needs no initial floor overlap. Three touching frictionless boxes of mass 200, 1 and 1 kg from top to bottom fall 0.2 m onto a fixed floor with zero restitution. At step 34 both builds exceed release energy by 2,121.14 J, including rotational motion. This violates the passive release budget. The switch alone cannot prevent it. The trace does not isolate which operation supplies the excess.

## Conclusion

In these elastic tests the local estimates substantially reduce observed energy growth at fixed iteration counts. Their strongest evidence is the repeated isolated bounce. Non-bouncing repair, finite iteration error and intermediate transfers in coupled systems remain open problems. Measuring realized work separately for each operation would help distinguish them.

See the [data and reproduction instructions](data/README.md), [engine comparison](figures/fig-energy-engines.png), and [eight-hour traces](figures/fig-energy-dataset-c.png).

## References

[1] J. Baumgarte, "Stabilization of Constraints and Integrals of Motion in Dynamical Systems," *Computer Methods in Applied Mechanics and Engineering*, vol. 1, no. 1, pp. 1–16, 1972. doi: [10.1016/0045-7825(72)90018-7](https://doi.org/10.1016/0045-7825(72)90018-7)

[2] E. Catto, "Iterative Dynamics with Temporal Coherence," presented at the Game Developers Conference, San Francisco, CA, 2005. [Online]. Available: https://box2d.org/files/ErinCatto_IterativeDynamics_GDC2005.pdf

[3] E. Catto, "Understanding Constraints," presented at the Game Developers Conference, San Francisco, CA, 2014. [Online]. Available: https://box2d.org/files/ErinCatto_UnderstandingConstraints_GDC2014.pdf

[4] E. Catto, "Solver2D," *Box2D*, Feb. 2024. [Online]. Available: https://box2d.org/posts/2024/02/solver2d/

[5] E. Catto, "Soft Constraints," presented at the Game Developers Conference, San Francisco, CA, 2011. [Online]. Available: https://box2d.org/files/ErinCatto_SoftConstraints_GDC2011.pdf

[6] M. Müller, B. Heidelberger, M. Hennix, and J. Ratcliff, "Position Based Dynamics," *Journal of Visual Communication and Image Representation*, vol. 18, no. 2, pp. 109–118, 2007. doi: [10.1016/j.jvcir.2007.01.005](https://doi.org/10.1016/j.jvcir.2007.01.005)

[7] M. Macklin, M. Müller, and N. Chentanez, "XPBD: Position-Based Simulation of Compliant Constrained Dynamics," in *Proc. 9th ACM SIGGRAPH Conference on Motion in Games (MIG)*, Burlingame, CA, 2016, pp. 49–54. doi: [10.1145/2994258.2994272](https://doi.org/10.1145/2994258.2994272)

[8] NVIDIA Corporation, "Rigid Body Dynamics," *PhysX SDK 5.4 Documentation*, 2024. [Online]. Available: https://nvidia-omniverse.github.io/PhysX/physx/5.4.1/docs/RigidBodyDynamics.html

[9] E. Hairer, C. Lubich, and G. Wanner, *Geometric Numerical Integration: Structure-Preserving Algorithms for Ordinary Differential Equations*, 2nd ed., Springer Series in Computational Mathematics, vol. 31. Berlin, Germany: Springer-Verlag, 2006. doi: [10.1007/3-540-30666-8](https://doi.org/10.1007/3-540-30666-8)

[10] J. Bender, K. Erleben, and J. Trinkle, "Interactive Simulation of Rigid Body Dynamics in Computer Graphics," *Computer Graphics Forum*, vol. 33, no. 1, pp. 246–270, 2014. doi: [10.1111/cgf.12272](https://doi.org/10.1111/cgf.12272)
