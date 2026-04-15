import numpy as np
import sys
import matplotlib.pyplot as plt
from shapely.geometry import Polygon, MultiPolygon, GeometryCollection
from shapely.ops import unary_union
import random
import json

# Get the index N from the command line arguments
N = sys.argv[1] if len(sys.argv) > 1 else 100

# Function to rotate a point around a pivot
def rotate_point(point, pivot, angle):
    angle_rad = np.radians(angle)
    x, y = point
    px, py = pivot
    x_new = px + np.cos(angle_rad) * (x - px) - np.sin(angle_rad) * (y - py)
    y_new = py + np.sin(angle_rad) * (x - px) + np.cos(angle_rad) * (y - py)
    return x_new, y_new

# Function to transform the triangle by rotating it around the pivot
def transform_triangle(triangle, pivot, angle):
    rotated_triangle = [rotate_point(v, (0, 0), angle) for v in triangle]
    translated_triangle = [(x + pivot[0], y + pivot[1]) for (x, y) in rotated_triangle]
    return translated_triangle

# Function to calculate the perimeter of a non-convex hull formed by the union of triangles
def non_convex_hull_perimeter(union):
    if isinstance(union, MultiPolygon):
        perimeter = sum(poly.exterior.length for poly in union.geoms)
    elif isinstance(union, Polygon):
        perimeter = union.exterior.length
    elif isinstance(union, GeometryCollection):
        perimeter = sum(poly.exterior.length for poly in union.geoms if isinstance(poly, Polygon))
    else:
        perimeter = 0
    return perimeter

# Function to find the best placement and rotation based on the smallest increase in perimeter
def find_best_triangle(triangle, vertices, triangles, union):
    min_increase = float('inf')
    best_triangle = None

    current_perimeter = non_convex_hull_perimeter(union)

    for vertex in vertices:
        for angle in range(0, 360, 45):
            transformed_triangle = transform_triangle(triangle, vertex, angle)
            if not check_overlap(transformed_triangle, triangles):
                # Calculate the new union including the transformed triangle
                new_union = union.union(Polygon(transformed_triangle))
                new_perimeter = non_convex_hull_perimeter(new_union)
                increase = new_perimeter - current_perimeter

                if increase < min_increase:
                    min_increase = increase
                    best_triangle = transformed_triangle

    return best_triangle

# NOTE: This would be faster, but there's some issue, it sometimes allows overlapping triangles...
def check_overlap_poly(new_triangle, union, tolerance=1e-9):
    new_poly = Polygon(new_triangle)
    intersection_area = new_poly.intersection(union).area
    if intersection_area > tolerance:
        return True
    return False

def check_overlap(new_triangle, triangles, tolerance=1e-9):
    new_poly = Polygon(new_triangle)
    for tri in triangles:
        tri_poly = Polygon(tri)
        # if new_poly.overlaps(tri_poly):
        intersection_area = new_poly.intersection(tri_poly).area
        if intersection_area > tolerance:
            return True
    return False


# Function to place the best triangle that increases the perimeter the least
def place_best_triangle(triangles, possible_placements, union):
    # Shuffle the vertices to introduce randomness
    random.shuffle(possible_placements)
    
    best_triangle = find_best_triangle(triangle_template, possible_placements, triangles, union)
    
    if best_triangle is not None:
        triangles.append(best_triangle)
        union = union.union(Polygon(best_triangle))  # Update the cached union with the new triangle
        return best_triangle, union
    return None, union

# Define the triangle with a base of 2 units and height of 1 unit
triangle_template = [(0, 0), (2, 0), (1, 1)]

triangles = []
possible_placements = [(0, 0), (2, 0), (1, 1)]

# Start with the initial triangle
initial_triangle = triangle_template
triangles.append(initial_triangle)
union = Polygon(initial_triangle)  # Initialize the cached union with the first triangle
possible_placements.extend(initial_triangle)

# Perform 10 steps of triangle placement
for _ in range(50):
    placed_triangle, union = place_best_triangle(triangles, possible_placements, union)
    if placed_triangle:
        new_vertices = placed_triangle
        possible_placements.extend(new_vertices)

# Save the triangles to a JSON file
triangles_json = {"triangles": triangles}
output_filename = f"level-{N}-fill.json"
with open(output_filename, "w") as f:
    json.dump(triangles_json, f)

# Plot the triangles with filled color
for tri in triangles:
    tri.append(tri[0])  # Close the triangle
    xs, ys = zip(*tri)
    plt.fill(xs, ys, edgecolor='black', alpha=0.7)

plt.gca().set_aspect('equal')
plt.show()