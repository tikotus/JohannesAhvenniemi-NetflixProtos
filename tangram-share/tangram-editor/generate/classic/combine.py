import json
import sys
from shapely.geometry import Polygon, LineString
from shapely.ops import unary_union
from collections import defaultdict
import matplotlib.pyplot as plt
import numpy as np

# Get the index N from the command line arguments
N = sys.argv[1] if len(sys.argv) > 1 else 100

# Load the mesh from level.json
input_filename = f"level-{N}-fill.json"
with open(input_filename, "r") as f:
    data = json.load(f)

# Function to round coordinates to a fixed precision
def round_coordinates(coords, precision=6):
    return [(round(x, precision), round(y, precision)) for x, y in coords]

def simplify_polygon(polygon, tol=1e-6):
    coords = list(polygon.exterior.coords)
    
    # Handle the case where the first and last vertices are the same and check collinearity
    if len(coords) > 3:
        # Check if the start/end vertex is collinear with its neighboring points
        prev = np.array(coords[-2])
        curr = np.array(coords[0])
        next = np.array(coords[1])
        
        # Vector between previous and next points
        vector1 = curr - prev
        vector2 = next - prev
        
        # Cross product to check if they are collinear
        cross_product = np.cross(vector1, vector2)
        
        # If collinear, skip the start/end vertex
        if np.abs(cross_product) <= tol:
            coords.pop(0)  # Remove the start point if it's redundant
            coords.pop(-1)  # Also remove the last point (which was identical to the start)
            coords.append(coords[0])  # Ensure the polygon is closed

    simplified_coords = [coords[0]]  # Start with the first vertex
    
    for i in range(1, len(coords) - 1):
        prev = np.array(simplified_coords[-1])
        curr = np.array(coords[i])
        next = np.array(coords[i + 1])
        
        # Vector between previous and next points
        vector1 = curr - prev
        vector2 = next - prev
        
        # Cross product to check if they are collinear
        cross_product = np.cross(vector1, vector2)
        
        # If cross product is near zero, points are collinear, skip current
        if np.abs(cross_product) > tol:
            simplified_coords.append(coords[i])
    
    simplified_coords.append(coords[-1])  # Add the last vertex (closing the polygon)
    
    # Remove duplicate consecutive vertices
    simplified_coords = [simplified_coords[i] for i in range(len(simplified_coords)) 
                         if i == 0 or not np.allclose(simplified_coords[i], simplified_coords[i - 1], atol=tol)]
    
    return Polygon(simplified_coords)



# Convert the list of vertices into Shapely Polygon objects with rounded coordinates
triangles = [Polygon(round_coordinates(tri)) for tri in data["triangles"]]

# Function to get all the edges of a polygon as LineStrings
def get_edges(polygon):
    coords = list(polygon.exterior.coords)
    edges = []
    for i in range(len(coords) - 1):
        edge = LineString([coords[i], coords[i + 1]])
        if edge.is_simple and not edge.is_empty:
            edges.append(edge)
    return edges

# Function to determine if two edges are equal within a tolerance
def are_edges_equal(edge1, edge2, tol=1e-6):
    coords1 = np.array(edge1.coords)
    coords2 = np.array(edge2.coords)
    return np.allclose(coords1, coords2, atol=tol) or np.allclose(coords1[::-1], coords2, atol=tol)

# Function to populate the edge map
def populate_edge_map(polygons):
    edge_map = defaultdict(list)
    for poly in polygons:
        edges = get_edges(poly)
        for edge in edges:
            normalized_edge = LineString(sorted(edge.coords))
            exists = False
            for existing_edge in edge_map.keys():
                if are_edges_equal(normalized_edge, existing_edge):
                    edge_map[existing_edge].append(poly)
                    exists = True
                    break
            if not exists:
                edge_map[normalized_edge].append(poly)
    return edge_map

# Step 1: Basic Edge Removal - Combine polygons that share an edge
edge_map = populate_edge_map(triangles)
combined_polygons = []
visited_polygons = set()

for edge, polys in edge_map.items():
    if len(polys) == 2:  # If exactly two polygons share this edge
        poly1, poly2 = polys
        if poly1 not in visited_polygons and poly2 not in visited_polygons:
            # Combine the two polygons
            merged = unary_union([poly1, poly2])
            combined_polygons.append(merged)
            visited_polygons.add(poly1)
            visited_polygons.add(poly2)

# Check for polygons that were not visited (i.e., did not share an edge)
for poly in triangles:
    if poly not in visited_polygons:
        combined_polygons.append(poly)

# Step 2: Second Edge Removal - Remove edges forming T-junctions that result in larger triangles

# Rebuild the edge map for the combined polygons
combined_polygons = [simplify_polygon(poly) for poly in combined_polygons]
edge_map = populate_edge_map(combined_polygons)

# Function to check if merging two polygons forms a simplified triangle (no T-junction vertices)
def is_simplified_triangle(poly1, poly2, tol=1e-6):
    merged = unary_union([poly1, poly2])
    simplified = simplify_polygon(merged)
    print(simplified)
    return isinstance(simplified, Polygon) and len(simplified.exterior.coords) == 4  # 3 unique vertices + 1 repeated

# Combine polygons that, when merged, form a simplified triangle
final_polygons = []
visited_polygons = set()

for edge, polys in edge_map.items():
    if len(polys) == 2:  # If exactly two polygons share this edge
        poly1, poly2 = polys
        if poly1 not in visited_polygons and poly2 not in visited_polygons:
            # Check if merging them forms a simplified triangle
            if is_simplified_triangle(poly1, poly2):
                merged = unary_union([poly1, poly2])
                simplified = merged.simplify(1e-6, preserve_topology=True)
                final_polygons.append(simplified)
                visited_polygons.add(poly1)
                visited_polygons.add(poly2)

# Check for polygons that were not visited in the final step
for poly in combined_polygons:
    if poly not in visited_polygons:
        final_polygons.append(poly)

simplified_polygons = [simplify_polygon(poly) for poly in final_polygons]

# Output the final simplified polygons after vertex removal
final_json = {"final_polygons": [list(poly.exterior.coords) for poly in simplified_polygons]}

output_filename = f"level-{N}-combine.json"
with open(output_filename, "w") as f:
    json.dump(final_json, f)

print(f"Output saved to {output_filename}")

# Optionally, plot the final result
for poly in simplified_polygons:
    xs, ys = poly.exterior.xy
    plt.fill(xs, ys, edgecolor='black', alpha=0.7)

plt.gca().set_aspect('equal')
plt.show()
