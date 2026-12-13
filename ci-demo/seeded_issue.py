# =============================================================================
# DELIBERATE DEMO VULNERABILITY. NOT PART OF THE APP. DELETE AFTER THE DEMO.
#
# This file exists only to show that CI's security scan catches a real bug class.
# It builds an SQL query by string concatenation from a request parameter, which
# allows SQL injection (CWE-89). Bandit flags it as B608; CodeQL flags it as
# py/sql-injection (CodeQL runs only while the repo is public, see docs/CI-DEMO.md).
#
# It is never imported: "ci-demo" is not a valid Python package name, nothing in
# bff/ or services/ references it, and importing it raises immediately.
# Steps to show the scan failing and then passing: docs/CI-DEMO.md
# =============================================================================
import sqlite3

from fastapi import FastAPI

if __name__ != "__main__":
    raise ImportError("ci-demo/seeded_issue.py is a deliberate vulnerability demo; never import it")

demo_app = FastAPI()


@demo_app.get("/demo/visitors")
def find_visitor(name: str) -> list:
    conn = sqlite3.connect(":memory:")
    # VULNERABLE ON PURPOSE: user input concatenated into SQL. The fix is a parameterised
    # query: conn.execute("SELECT id, name FROM visitors WHERE name = ?", (name,))
    query = "SELECT id, name FROM visitors WHERE name = '" + name + "'"
    return conn.execute(query).fetchall()
