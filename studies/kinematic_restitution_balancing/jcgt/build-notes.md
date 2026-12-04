# Building `krb.tex`

Official JCGT class and bibliography style vendored from [jcgt.org/write.html](https://jcgt.org/write.html) (LaTeX template updated 2025-08-06; `jcgt-template.zip`).

## Prerequisites

`pdflatex` and `bibtex` (TeX Live).

`CC-BY-ND.png` ships with the official JCGT template and is required by `\afterdoc` in `jcgt.cls` (article CC BY-ND 4.0 badge).

## Candidate build

Run from this directory with Python, Matplotlib and zip available.

```bash
python3 ../check-results.py ../data
for f in ../plot-energy-*.py; do python3 "$f"; done
bash pack-supplement.sh
unzip -tq krb-supplement.zip
pdflatex -halt-on-error krb.tex
bibtex krb
pdflatex -halt-on-error krb.tex
pdflatex -halt-on-error krb.tex
```

Use [the capture protocol](../data/README.md) to repeat experiments. The paper pins the engine revision and includes study programs in the archive. Leave editorial metadata in the official template unset until assigned. The older PHASE0 checklist predates this rerun.
