import matplotlib.pyplot as plt
import numpy as np
import math
import json
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import unary_union

def convert_coords(coords):
    """
    Converts (x, y) coordinates to (x, new_y, 'U'/'D') based on the given rules:
    - If y % 2 == 0, it's a 'D' (down) triangle.
    - If y % 2 == 1, it's a 'U' (up) triangle.
    - new_y is floor(y / 2).
    """
    converted_coords = []
    
    for x, y in coords:
        new_y = math.floor(y / 2)
        if y % 2 == 0:
            converted_coords.append((x, new_y, 'D'))
        else:
            converted_coords.append((x, new_y, 'U'))
    
    return converted_coords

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
    norm_y = ((centroid[1] - min_y) / height) * scale
    return [norm_x, norm_y, centroid[2]]
    


def normalize_polygon(polygon, min_x, min_y, width, height, scale=100):
    """
    Normalize a polygon's coordinates based on the bounding box and scale.
    """
    normalized_coords = []
    for x, y in polygon.exterior.coords:
        norm_x = ((x - min_x) / width) * scale
        norm_y = ((y - min_y) / height) * scale
        normalized_coords.append((norm_x, norm_y))
    return Polygon(normalized_coords)

def export_mesh(meshes):
    """
    Exports the meshes as a list of lists of coordinate pairs.
    Each block of polygons is represented as a separate mesh.
    """
    mesh_data = []
    min_x, min_y, max_x, max_y = float('inf'), float('inf'), float('-inf'), float('-inf')
    for mesh in meshes:
        # Calculate the bounding box for the entire mesh
        for poly in mesh:
            bounds = poly["polygon"].bounds
            min_x = min(min_x, bounds[0])
            min_y = min(min_y, bounds[1])
            max_x = max(max_x, bounds[2])
            max_y = max(max_y, bounds[3])

    width = max_x - min_x
    height = max_y - min_y

    for mesh in meshes:

        mesh_block = []
        
        for poly in mesh:
            normalized_polygon = normalize_polygon(poly["polygon"], min_x, min_y, width, height)
            polygon_data = []
            for coord in normalized_polygon.exterior.coords:
                polygon_data.append({"coordinates": coord, "color": [1, 1, 1, 1]})
            mesh_block.append({"polygon": polygon_data, "centroids": [normalize_centroid(point, min_x, min_y, width, height) for point in poly["centroids"]]})
        
        mesh_data.append(mesh_block)

    mesh_json = json.dumps(mesh_data, indent=4)
    print(mesh_json)
    return mesh_data

def centroid(triangle):
    x_coords = [point[0] for point in triangle.exterior.coords]
    y_coords = [point[1] for point in triangle.exterior.coords]
    centroid_x = sum(x_coords) / len(triangle.exterior.coords)
    centroid_y = sum(y_coords) / len(triangle.exterior.coords)
    d = sum([y - centroid_y for y in y_coords[:3]]) > 0 and 1 or -1
    return [centroid_x, centroid_y, d]

def plot_custom_triangle_grid(coord_blocks, a, colormap):
    """
    Plots polygons formed by the union of triangles based on blocks of coordinates.
    Each block corresponds to a separate mesh.
    """
    fig, ax = plt.subplots()
    ax.set_aspect('equal')

    meshes = []
    
    for block_index, coord_groups in enumerate(coord_blocks):
        colors = plt.get_cmap(colormap)(np.linspace(0, 1, len(coord_groups)))
        block_polygons = []
        
        for group_index, coord_group in enumerate(coord_groups):
            converted_coords = convert_coords(coord_group)
            triangles = []
            
            for (x, y, orientation) in converted_coords:
                C_x = x * a - y % 2 * a * 0.5 - math.floor(y / 2) * a
                C_y = y * (np.sqrt(3) / 2) * a
                triangle = plot_pointy_top_triangle(ax, C_x, C_y, a, orientation, colors[group_index % len(colors)])
                triangles.append(triangle)
            
            # Union the triangles to form a single polygon
            unioned_polygon = unary_union(triangles)
            # Plot the unioned polygon
            ax.fill(*unioned_polygon.exterior.xy, color=colors[group_index % len(colors)], edgecolor='black')
            block_polygons.append({"polygon": unioned_polygon, "centroids": [centroid(tri) for tri in triangles]})
        
        # Add the block of polygons as a separate mesh
        meshes.append(block_polygons)
    
    export_mesh(meshes)

    ax.autoscale_view()
    plt.gca().set_aspect('equal', adjustable='box')
    plt.grid(False)
    plt.gca().invert_yaxis()
    # plt.axis('off')
    plt.show()

# Parse the coordinates from the file
coord_groups = parse_coords_file('coords.txt')
print(coord_groups)
# Parameters
side_length = 1  # Side length of the triangles
colormap = 'viridis'  # Colormap to use (e.g., 'viridis', 'plasma', 'inferno', etc.)

# Plot the custom triangle grid
plot_custom_triangle_grid(coord_groups, side_length, colormap)
