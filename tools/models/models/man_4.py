"""Heavier man in a work jacket, on the figure of man.py."""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from man import figure


def build(m):
    figure(m, False, 'big_man')
