"""Older woman with a knitted hat, on the figure of man.py."""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from man import figure


def build(m):
    figure(m, True, 'old_woman')
