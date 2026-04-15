import matplotlib.pyplot as plt
import numpy as np
import math
import json
import random
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import unary_union


def calculate_bounding_box(polygons):
    min_x = float('inf')
    min_y = float('inf')
    max_x = float('-inf')
    max_y = float('-inf')

    for polygon in polygons:
        for x, y in polygon.exterior.coords:
            if x < min_x:
                min_x = x
            if y < min_y:
                min_y = y
            if x > max_x:
                max_x = x
            if y > max_y:
                max_y = y

    return min_x, min_y, max_x, max_y

def split_into_quadrants(min_x, min_y, max_x, max_y):
    mid_x = (min_x + max_x) / 2
    mid_y = (min_y + max_y) / 2
    quadrants = [
        (min_x, min_y, mid_x, mid_y),
        (mid_x, min_y, max_x, mid_y),
        (mid_x, mid_y, max_x, max_y),
        (min_x, mid_y, mid_x, max_y),
    ]
    return quadrants

def triangle_centroid(triangle):
    x_coords = [point[0] for point in triangle.exterior.coords]
    y_coords = [point[1] for point in triangle.exterior.coords]
    centroid_x = sum(x_coords) / len(triangle.exterior.coords)
    centroid_y = sum(y_coords) / len(triangle.exterior.coords)
    d = sum([y - centroid_y for y in y_coords[:3]]) > 0 and 1 or -1
    return [centroid_x, centroid_y, d]

def calculate_centroid(polygon):
    x_coords = [x for x, y in polygon.exterior.coords]
    y_coords = [y for x, y in polygon.exterior.coords]
    centroid_x = sum(x_coords) / len(x_coords)
    centroid_y = sum(y_coords) / len(y_coords)
    return centroid_x, centroid_y

def get_group_index(centroid, groups):
    cx, cy = centroid
    min_distance = float('inf')
    min_distance_index = 0
    for i, (gx_min, gy_min, gx_max, gy_max) in enumerate(groups):
        g_center_x = (gx_min + gx_max) / 2
        g_center_y = (gy_min + gy_max) / 2
        distance = ((cx - g_center_x) ** 2 + (cy - g_center_y) ** 2) ** 0.5
        if distance < min_distance:
            min_distance = distance
            min_distance_index = i
    return min_distance_index

def assign_polygons_to_groups(polygons, group_areas):
    groups = [[] for _ in group_areas]

    for poly in polygons:
        centroid = calculate_centroid(poly["polygon"])
        closest_group_index = get_group_index(centroid, group_areas)
        groups[closest_group_index].append(poly)
    
    return groups


def round_coordinates(coords, precision=8):
    """
    Rounds the coordinates to a fixed precision to reduce floating-point errors.
    """
    return [(round(x, precision), round(y, precision)) for x, y in coords]



def plot_pointy_top_triangle(ax, C_x, C_y, a, orientation, color):
    """
    Plots a single pointy-top triangle with a given center (C_x, C_y), 
    side length a, and orientation ('U' for up triangle, 'D' for down triangle).
    The triangle is filled with a specified color.
    """
    h = (np.sqrt(3) / 2) * a  # Height of the equilateral triangle

    if orientation == 'D':
        vertices = np.array([
            [C_x, C_y + h],           # Top vertex
            [C_x - a / 2, C_y],       # Bottom left vertex
            [C_x + a / 2, C_y]        # Bottom right vertex
        ])
    elif orientation == 'U':
        vertices = np.array([
            [C_x - a / 2, C_y],           # Bottom vertex
            [C_x - a, C_y + h],       # Top left vertex
            [C_x, C_y + h]        # Top right vertex
        ])
    else:
        raise ValueError("Orientation must be 'U' or 'D'")
    
    vertices = round_coordinates(vertices)  

    return Polygon(vertices)

def create_triangle(coord, pointy):
    a = 1
    x = coord[0]
    y = coord[1]
    orientation = coord[2]
    h = (np.sqrt(3) / 2) * a  # Height of the equilateral triangle
    if pointy:
        C_x = x * a - y % 2 * a * 0.5 - math.floor(y / 2) * a
        C_y = y * (np.sqrt(3) / 2) * a


        if orientation == 'D':
            vertices = np.array([
                [C_x, C_y + h],           # Top vertex
                [C_x - a / 2, C_y],       # Bottom left vertex
                [C_x + a / 2, C_y]        # Bottom right vertex
            ])
        elif orientation == 'U':
            vertices = np.array([
                [C_x - a / 2, C_y],           # Bottom vertex
                [C_x - a, C_y + h],       # Top left vertex
                [C_x, C_y + h]        # Top right vertex
            ])
        else:
            raise ValueError("Orientation must be 'U' or 'D'")
    else:
        C_x = x * math.sqrt(3) / 2
        C_y = y * 1 + x * 0.5
        if orientation == 'D':
            vertices = np.array([
                [C_x, C_y],
                [C_x, C_y + 1],
                [C_x + h, C_y + 0.5],
            ])
        elif orientation == 'U':
            vertices = np.array([
                [C_x, C_y + 1],
                [C_x + h, C_y + 1.5],
                [C_x + h, C_y + 0.5],
            ])
        else:
            raise ValueError("Orientation must be 'U' or 'D'")

    vertices = round_coordinates(vertices)  

    return Polygon(vertices)

def parse_coords_file(filename):
    """
    Reads the coordinates from a file and returns a list of lists of lists of coordinates.
    Each block of lines (separated by an empty line) corresponds to a group of coordinate sets.
    """
    with open(filename, 'r') as file:
        lines = file.readlines()
        coord_blocks = []
        current_block = []
        
        for line in lines:
            line = line.strip()
            if line == "":  # If the line is empty, start a new block
                if current_block:
                    coord_blocks.append(current_block)
                    current_block = []
            else:
                coords = []
                raw_coords = line.split()
                for coord in raw_coords:
                    if coord:  # Check if the item is not an empty string
                        try:
                            x, y = map(int, coord.split(','))
                            coords.append((x, y))
                        except ValueError:
                            print(f"Skipping invalid coordinate: {coord}")
                if coords:  # Only add non-empty coordinate groups
                    current_block.append(coords)
        
        # Add the last block if it wasn't added
        if current_block:
            coord_blocks.append(current_block)
            
    return coord_blocks

def normalize_centroid(centroid, min_x, min_y, width, height, scale=100):
    norm_x = ((centroid[0] - min_x) / width) * scale
    norm_y = ((centroid[1] - min_y) / width) * scale
    return [norm_x, norm_y, centroid[2]]
    


def normalize_polygon(polygon, min_x, min_y, width, height, scale=100):
    """
    Normalize a polygon's coordinates based on the bounding box and scale.
    """
    normalized_coords = []
    for x, y in polygon.exterior.coords:
        norm_x = ((x - min_x) / width) * scale
        norm_y = ((y - min_y) / width) * scale
        normalized_coords.append((norm_x, norm_y))
    return Polygon(normalized_coords)

def export_mesh(polygon_groups, pointy):
    """
    Exports the meshes as a list of lists of coordinate pairs.
    Each block of polygons is represented as a separate mesh.
    """
    mesh_data = []
    min_x, min_y, max_x, max_y = float('inf'), float('inf'), float('-inf'), float('-inf')
    for group in polygon_groups:
        # Calculate the bounding box for the entire mesh
        for poly in group:
            bounds = poly["polygon"].bounds
            min_x = min(min_x, bounds[0])
            min_y = min(min_y, bounds[1])
            max_x = max(max_x, bounds[2])
            max_y = max(max_y, bounds[3])

    width = max_x - min_x
    height = max_y - min_y

    for group in polygon_groups:

        mesh_block = []
        
        for poly in group:
            normalized_polygon = normalize_polygon(poly["polygon"], min_x, min_y, width, height)
            polygon_data = []
            for coord in normalized_polygon.exterior.coords:
                polygon_data.append({"coordinates": coord, "color": [1, 1, 1, 1]})
            mesh_block.append({"polygon": polygon_data, "centroids": [normalize_centroid(point, min_x, min_y, width, height) for point in poly["centroids"]]})
        
        mesh_data.append(mesh_block)

    mesh_json = json.dumps({"pointy":pointy, "sections":mesh_data}, indent=4)
    print(mesh_json)
    return mesh_data

def centroid(triangle):
    x_coords = [point[0] for point in triangle.exterior.coords]
    y_coords = [point[1] for point in triangle.exterior.coords]
    centroid_x = sum(x_coords) / len(triangle.exterior.coords)
    centroid_y = sum(y_coords) / len(triangle.exterior.coords)
    d = sum([y - centroid_y for y in y_coords[:3]]) > 0 and 1 or -1
    return [centroid_x, centroid_y, d]


def find_overlapping_segments(polygons):
    """
    Finds overlapping segments in the polygons and returns sorted pairs of overlapping segments.
    """
    segments = []
    for poly in polygons:
        coords = poly["polygon"].exterior.coords
        for i in range(len(coords) - 1):
            segment = tuple(sorted([coords[i], coords[i + 1]]))
            segments.append((segment, poly))

    # Sort segments by their coordinates
    segments.sort(key=lambda x: (x[0][0][0], x[0][0][1], x[0][1][0], x[0][1][1]))

    # Pair overlapping segments
    segment_pairs = []
    i = 0
    while i < len(segments) - 1:
        if segments[i][0] == segments[i + 1][0]:
            segment_pairs.append((segments[i], segments[i + 1]))
            i += 2
        else:
            i += 1

    return segment_pairs

def is_convex(polygon):
    """
    Check if a polygon is convex.
    A polygon is convex if all its internal angles are less than 180 degrees.
    """
    if isinstance(polygon, MultiPolygon):
        return all(is_convex(p) for p in polygon.geoms)

    if not isinstance(polygon, Polygon) or len(polygon.exterior.coords) < 4:
        return False  # Triangles are always convex, but we ensure it is a polygon.

    coords = list(polygon.exterior.coords)
    coords.pop()  # Remove the closing coordinate which is a duplicate of the first.

    def cross_product(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    signs = []
    for i in range(len(coords)):
        o, a, b = coords[i], coords[(i + 1) % len(coords)], coords[(i + 2) % len(coords)]
        cp = cross_product(o, a, b)
        signs.append(cp > 0)

    return all(signs) or not any(signs)

def aspect_ratio_of_polygon(polygon_points):
    polygon = Polygon(polygon_points)
    min_rectangle = polygon.minimum_rotated_rectangle
    x, y = min_rectangle.exterior.xy
    width = np.linalg.norm([x[0] - x[1], y[0] - y[1]])
    height = np.linalg.norm([x[1] - x[2], y[1] - y[2]])
    return max(width / height, height / width)

def merge_segments(polygons, segment_pairs, target_removed_percentage=0.5):
    """
    Merges polygons sharing segment pairs until 50% of the segments have been merged,
    but only if the resulting polygon is convex.
    """
    original_segment_count = len(segment_pairs) * 2
    segments_to_remove = int(original_segment_count * target_removed_percentage)

    removed_segments = 0
    i = 0
    while i < 25:
        i = i + 1
        if removed_segments >= segments_to_remove or not segment_pairs:
            break

        # Get random (seg1, poly1), (seg2, poly2) from segment_pairs
        (seg1, poly1), (seg2, poly2) = random.choice(segment_pairs)

        if poly1 not in polygons or poly2 not in polygons:
            continue

        # Attempt to merge polygons
        merged_polygon = unary_union([poly1["polygon"], poly2["polygon"]])
        if aspect_ratio_of_polygon(merged_polygon) > 3.0:
            continue

        if not is_convex(merged_polygon):
            continue

        polygons.remove(poly1)
        polygons.remove(poly2)
        
        #if isinstance(merged_polygon, MultiPolygon):
        #    polygons.extend(merged_polygon.geoms)
        #else:
        polygons.append({"polygon":merged_polygon, "centroids":poly1["centroids"] + poly2["centroids"]})

        removed_segments += 2
        segment_pairs.remove(((seg1, poly1), (seg2, poly2)))

    return polygons




with open("coords.json", 'r') as file:
    data = json.load(file)
triangles = [create_triangle(coord, data["pointy"]) for i, coord in enumerate(data["coords"])]

merged_polygons = [{"polygon":tri, "centroids":[triangle_centroid(tri)]} for tri in triangles]
for _ in range(5):
    segment_pairs = find_overlapping_segments(merged_polygons)
    # Find and sort overlapping segments
    # Merge polygons by segment pairs, removing 50% of segments
    merged_polygons = merge_segments(merged_polygons, segment_pairs, target_removed_percentage=0.25)

min_x, min_y, max_x, max_y = calculate_bounding_box([poly["polygon"] for poly in merged_polygons])
group_areas = split_into_quadrants(min_x, min_y, max_x, max_y)
polygon_groups = assign_polygons_to_groups(merged_polygons, group_areas)

export_mesh(polygon_groups, data["pointy"])

fig, ax = plt.subplots()
ax.set_aspect('equal')
# for i, tri in enumerate(triangles):
#     ax.fill(*tri.exterior.xy, color='red', edgecolor='black')
# for poly in polygon_groups[0]:
#     ax.fill(*poly["polygon"].exterior.xy, color='red', edgecolor='black')
colormap = 'viridis'
colors = plt.get_cmap(colormap)(np.linspace(0, 1, len(polygon_groups)))
for group_index, group in enumerate(polygon_groups):
    for poly in group:
        ax.fill(*poly["polygon"].exterior.xy, color=colors[group_index], edgecolor='black')
ax.autoscale_view()
plt.gca().set_aspect('equal', adjustable='box')
plt.grid(False)
plt.gca().invert_yaxis()
# plt.axis('off')
plt.show()

# coord_groups = [data]
# Parameters
# side_length = 1  # Side length of the triangles
# colormap = 'viridis'  # Colormap to use (e.g., 'viridis', 'plasma', 'inferno', etc.)

# Plot the custom triangle grid
# plot_custom_triangle_grid(coord_groups, side_length, colormap)
