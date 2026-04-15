import os
import subprocess

def find_next_index(prefix="level-", suffix=".json"):
    index = 1
    while os.path.exists(f"{prefix}{index}{suffix}"):
        index += 1
    return index

def run_script(script_name, args):
    try:
        subprocess.run(['python', script_name] + args, check=True)
    except subprocess.CalledProcessError as e:
        print(f"Error running {script_name}: {e}")
        exit(1)

if __name__ == "__main__":
    # Find the next available index
    next_index = find_next_index()

    # Run fill.py to generate level.json
    print("Running fill.py...")
    run_script('fill.py', [str(next_index)])
    

    # Run combine.py with the next available index
    print(f"Running combine.py with index {next_index}...")
    run_script('combine.py', [str(next_index)])

    print(f"Running split.py with index {next_index}...")
    input_filename = f"level-{next_index}-combine.json"
    run_script('split.py', [str(next_index), input_filename])

    print("All scripts have been successfully executed.")
