"""Adult woman in a winter coat: the figure of man.py with other numbers."""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from man import figure


def build(m):
    figure(m, True)
