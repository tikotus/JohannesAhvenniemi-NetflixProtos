import json
import subprocess

def parse_clingo_output(output):
    # Parse the JSON output from Clingo
    data = json.loads(output)
    answer_sets = data['Call'][0]['Witnesses'][0]['Value']
    
    # Extract atoms and convert them into the desired format
    atoms = []
    for atom in answer_sets:
        if atom.startswith('cell('):
            parts = atom[5:-1].split(',')
            X, Y, Number = map(int, parts)
            atoms.append((X, Y, Number))
    
    return atoms

def convert_to_one_dimensional(atoms, width):
    # Initialize the one-dimensional array
    one_dimensional_array = [0] * (width * width)
    
    # Populate the one-dimensional array
    for (X, Y, Number) in atoms:
        index = (Y - 1) * width + (X - 1)
        one_dimensional_array[index] = str(Number)
    
    return one_dimensional_array

# File path to the level.lp file
file_path = 'level.lp'

with open(file_path, 'r') as file:
    content = file.read()
    atoms = parse_clingo_output(content)


# Define the width of the grid
width = 6

# Convert the atoms to a one-dimensional array
one_dimensional_array = convert_to_one_dimensional(atoms, width)

# Print the one-dimensional array
print(one_dimensional_array)
