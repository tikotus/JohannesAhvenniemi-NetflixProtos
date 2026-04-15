import numpy as np
import matplotlib.pyplot as plt
from PIL import Image
import random
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import unary_union

def create_mesh(rows, cols, side_length=1):
    """
    Creates a mesh of equilateral triangles with specified rows and columns.
    Returns the vertices and the triangles (each triangle is a list of 3 vertex indices).
    """
    height = np.sqrt(3) / 2 * side_length  # Height of an equilateral triangle
    vertices = []
    triangles = []
    
    for row in range(rows):
        for col in range(cols):
            # Offset for even and odd rows
            x_offset = col * side_length + (row % 2) * (side_length / 2)
            y_offset = row * height
            
            # Create vertices
            v1 = np.array([x_offset, y_offset])
            v2 = np.array([x_offset + side_length, y_offset])
            v3 = np.array([x_offset + side_length / 2, y_offset + height])
            vertices.extend([v1, v2, v3])
            
            # Index of the vertices
            i = len(vertices) - 3
            triangles.append([i, i+1, i+2])
            
            # Create the second triangle (upside-down)
            v4 = np.array([x_offset + side_length + side_length / 2, y_offset + height])
            vertices.append(v4)
            triangles.append([i+2, i+1, i+3])
    
    return np.array(vertices), np.array(triangles)

def polygons_from_triangles(vertices, triangles):
    """
    Converts a list of triangles into Shapely polygons.
    """
    return [Polygon(vertices[triangle]) for triangle in triangles]

def find_overlapping_segments(polygons):
    """
    Finds overlapping segments in the polygons and returns sorted pairs of overlapping segments.
    """
    segments = []
    for poly in polygons:
        for i in range(len(poly.exterior.coords) - 1):
            segment = tuple(sorted([poly.exterior.coords[i], poly.exterior.coords[i + 1]]))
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
        merged_polygon = unary_union([poly1, poly2])
        if aspect_ratio_of_polygon(merged_polygon) > 3.0:
            continue

        if not is_convex(merged_polygon):
            continue

        polygons.remove(poly1)
        polygons.remove(poly2)
        
        if isinstance(merged_polygon, MultiPolygon):
            polygons.extend(merged_polygon.geoms)
        else:
            polygons.append(merged_polygon)

        removed_segments += 2
        segment_pairs.remove(((seg1, poly1), (seg2, poly2)))

    return polygons



def normalize_vertex(vertex, bb):
    size = bb[1] - bb[0]
    aspect = size[0] / size[1]
    return (vertex - bb[0]) / size * [aspect, 1]

def sample_image_at_vertex(vertex, bb, image):
    """
    Samples the image at each vertex, including the alpha channel.
    Returns the colors and alpha values for each vertex.
    """
    img_width, img_height = image.size
    
    # Convert vertex coordinates to image pixel coordinates
    x, y = normalize_vertex(vertex, bb)
    x_img = int(x * img_width)
    y_img = int(y * img_height)
    x_img = max(0, min(x_img, img_width - 1))
    y_img = max(0, min(y_img, img_height - 1))
    color = np.array(image.getpixel((x_img, y_img)))
    
    return color[:3], color[3]

def sample_image_at_vertices(vertices, bb, image):
    """
    Samples the image at each vertex, including the alpha channel.
    Returns the colors and alpha values for each vertex.
    """
    img_width, img_height = image.size
    colors = []
    alphas = []
    
    for vertex in vertices:
        # Convert vertex coordinates to image pixel coordinates
        x, y = normalize_vertex(vertex, bb)
        x_img = int(x * img_width)
        y_img = int(y * img_height)
        x_img = max(0, min(x_img, img_width - 1))
        y_img = max(0, min(y_img, img_height - 1))
        color = np.array(image.getpixel((x_img, y_img)))
        
        colors.append(color[:3])  # Discard alpha channel for colors
        alphas.append(color[3])  # Keep alpha channel
    
    return np.array(colors), np.array(alphas)

def calc_bounding_box(vertices):
    min_coords = np.min(vertices, axis=0)
    max_coords = np.max(vertices, axis=0)
        
    bounding_box = [min_coords, max_coords]
    return bounding_box

def filter_polygons_by_alpha(polygons, bb, image, threshold=0.0):
    """
    Filters out polygons whose average alpha value is below the threshold.
    """
    filtered_polygons = []
    for poly in polygons:
        if np.mean([sample_image_at_vertex(vertex, bb, image)[1] for vertex in poly.exterior.coords]) > threshold * 255:
            filtered_polygons.append(poly)
    
    return filtered_polygons

def remove_island_polygons(polygons):
    """
    Removes polygons that do not share any edge with other polygons (islands).
    """
    non_island_polygons = []
    segments = {}
    
    # Collect all segments and the polygons they belong to
    for poly in polygons:
        for i in range(len(poly.exterior.coords) - 1):
            segment = tuple(sorted([poly.exterior.coords[i], poly.exterior.coords[i + 1]]))
            if segment in segments:
                segments[segment].append(poly)
            else:
                segments[segment] = [poly]

    # Filter out polygons that don't share any edge
    for poly in polygons:
        shared_edges = sum([1 for i in range(len(poly.exterior.coords) - 1)
                            if len(segments[tuple(sorted([poly.exterior.coords[i], poly.exterior.coords[i + 1]]))]) > 1])
        if shared_edges > 0:
            non_island_polygons.append(poly)

    return non_island_polygons



# Parameters
side_length = 10  # Length of each side of the triangles (increase for larger mesh)
rows = 10         # Number of rows of triangles
cols = 10         # Number of columns of triangles
iterations = 0   # Number of merging iterations

# Load image
image = Image.open("fox.png").convert("RGBA")  # Convert to RGBA to handle transparency

# Create the mesh
vertices, triangles = create_mesh(rows, cols, side_length)

# Convert triangles to polygons
polygons = polygons_from_triangles(vertices, triangles)

hires_vertices, hires_triangles = create_mesh(rows*4, cols*4, side_length)

# Convert triangles to polygons
hires_polygons = polygons_from_triangles(hires_vertices, hires_triangles)


# Calculate bounding box
bb = calc_bounding_box(vertices)

# Sample the image at each vertex, including alpha values
colors, alphas = sample_image_at_vertices(vertices, bb, image)

hires_bb = calc_bounding_box(hires_vertices)
hires_colors, hires_alphas = sample_image_at_vertices(hires_vertices, hires_bb, image)

# Filter polygons based on average alpha value before merging
# polygons = filter_polygons_by_alpha(polygons, bb, image)
polygons = remove_island_polygons(polygons)

merged_polygons = polygons.copy()
for _ in range(iterations):
    segment_pairs = find_overlapping_segments(merged_polygons)
    # Find and sort overlapping segments
    # Merge polygons by segment pairs, removing 50% of segments
    merged_polygons = merge_segments(merged_polygons, segment_pairs, target_removed_percentage=0.25)

# Remove island polygons

# Plot the mesh with colors using Matplotlib

import json

def export_mesh_with_colors(polygons, bb, image):
    """
    Exports the unmerged polygons as a list of lists of coordinate pairs with associated colors.
    Each polygon is represented as a list of dictionaries, where each dictionary
    contains the coordinate pair and its corresponding color.
    """
    mesh_data = []

    # Create a mapping from vertex coordinates to colors
    vertex_color_map = {tuple(vertex): color for vertex, color in zip(vertices, colors)}

    for poly in polygons:
        if isinstance(poly, Polygon):
            polys = [poly]
        elif isinstance(poly, MultiPolygon):
            polys = poly.geoms
        else:
            continue

        for p in polys:
            coords = list(p.exterior.coords)
            polygon_data = []
            # x, y = p.exterior.xy
            # mean_coord_x = np.mean(x)
            # mean_coord_y = np.mean(y)
            # color,alpha = sample_image_at_vertex([mean_coord_x, mean_coord_y], bb, image)

            for coord in coords:
                # Retrieve the color associated with this vertex
                color,alpha = sample_image_at_vertex(coord, bb, image)
                
                # Append the coordinate and color as a dictionary
                polygon_data.append({
                    "coordinates": coord,
                    "color": [color[0]/255.0, color[1]/255.0, color[2]/255.0, alpha/255.0]
                })

            mesh_data.append(polygon_data)

    return mesh_data


def export_mesh(polygons):
    """
    Exports the polygons as a list of lists of coordinate pairs.
    Each polygon is represented as a list of coordinate pairs.
    """
    mesh_data = []

    for poly in polygons:
        if isinstance(poly, Polygon):
            polys = [poly]
        elif isinstance(poly, MultiPolygon):
            polys = poly.geoms
        else:
            continue

        for p in polys:
            polygon_data = []
            for coord in p.exterior.coords:
                polygon_data.append({"coordinates": coord})
            mesh_data.append(polygon_data)

    return mesh_data

# Assuming `polygons` is the list of polygons after processing
unmerged_mesh_data_with_colors = export_mesh_with_colors(polygons, bb, image)
merged_mesh_data = export_mesh(merged_polygons)

mesh_export = {
    "unmerged_mesh": unmerged_mesh_data_with_colors,
    "merged_mesh": merged_mesh_data
}

# Convert the mesh data to JSON format and print it
mesh_json = json.dumps(mesh_export, indent=4)
print(mesh_json)

def plot_colored_mesh(vertices, polygons, bb, image):
    """
    Plots the mesh of polygons (triangles, quads, etc.) with vertex colors preserved using Matplotlib.
    """
    plt.figure(figsize=(8, 8))

    for i, poly in enumerate(polygons):
        if isinstance(poly, Polygon):
            polys = [poly]
        elif isinstance(poly, MultiPolygon):
            polys = poly.geoms
        else:
            continue

        
        for p in polys:
            x, y = p.exterior.xy
            mean_coord_x = np.mean(x)
            mean_coord_y = np.mean(y)
            poly_color,poly_alpha = sample_image_at_vertex([mean_coord_x, mean_coord_y], bb, image)
        

            plt.fill(
                x, y, 
                color='white',
                alpha=1,
                edgecolor='black', 
                linewidth=0.1
            )
    
    plt.gca().set_aspect('equal')
    plt.gca().invert_yaxis()  
    plt.show()

# plot_colored_mesh(hires_vertices, hires_polygons, hires_colors, hires_alphas)
plot_colored_mesh(vertices, polygons, bb, image)

