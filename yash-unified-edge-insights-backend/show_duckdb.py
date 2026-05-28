import duckdb
import pandas as pd

DUCKDB_PATH = "demo.duckdb"

con = duckdb.connect(DUCKDB_PATH, read_only=True)

tables = con.execute("SHOW TABLES").fetchall()
table_names = [t[0] for t in tables]

print(f"Found {len(table_names)} table(s): {', '.join(table_names)}\n")

for table in table_names:
    print("=" * 60)
    print(f"TABLE: {table}")
    print("=" * 60)

    schema = con.execute(f"DESCRIBE {table}").fetchdf()
    print("Schema:")
    print(schema.to_string(index=False))
    print()

    count = con.execute(f'SELECT COUNT(*) FROM "{table}"').fetchone()[0]
    print(f"Row count: {count:,}")

    if count > 0:
        df = con.execute(f'SELECT * FROM "{table}" LIMIT 10').fetchdf()
        print(f"\nSample rows (up to 10):")
        pd.set_option("display.max_columns", None)
        pd.set_option("display.width", 200)
        pd.set_option("display.max_colwidth", 50)
        print(df.to_string(index=False))

    print()

con.close()
