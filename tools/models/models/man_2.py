"""Older man with a flat cap and a long coat, on the figure of man.py."""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from man import figure


def build(m):
    figure(m, False, 'old_man')
