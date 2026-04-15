import cv2
import numpy as np

def detect_edges(image):
    # Convert the image to grayscale
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    
    # Use Gaussian blur to reduce noise and improve edge detection
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    
    # Perform edge detection using Canny
    edges = cv2.Canny(blurred, 50, 150)
    
    return edges

def find_contour_edges(edges):
    # Find contours in the edge-detected image
    contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    
    # Get the largest contour, assuming it is the central object
    contour = max(contours, key=cv2.contourArea)
    
    return contour

def calculate_contour_length(contour):
    total_length = 0
    for i in range(len(contour)):
        pt1 = contour[i][0]
        pt2 = contour[(i + 1) % len(contour)][0]
        total_length += np.sqrt((pt2[0] - pt1[0]) ** 2 + (pt2[1] - pt1[1]) ** 2)
    return total_length

def scale_contour(contour, scale_factor):
    # Find the centroid of the contour to scale relative to the center
    M = cv2.moments(contour)
    cx = int(M['m10'] / M['m00'])
    cy = int(M['m01'] / M['m00'])
    
    scaled_contour = []
    for i in range(len(contour)):
        pt = contour[i][0]
        scaled_x = int(cx + scale_factor * (pt[0] - cx))
        scaled_y = int(cy + scale_factor * (pt[1] - cy))
        scaled_contour.append([scaled_x, scaled_y])
    
    return np.array(scaled_contour, dtype=np.int32).reshape((-1, 1, 2))

def create_evenly_spaced_contour(contour, L):
    target_spacing = L / 100
    new_contour = []
    accumulated_distance = 0
    current_point = contour[0][0]
    new_contour.append(tuple(current_point))

    for i in range(1, len(contour)):
        pt1 = current_point
        pt2 = contour[i][0]
        segment_length = np.sqrt((pt2[0] - pt1[0]) ** 2 + (pt2[1] - pt1[1]) ** 2)

        while accumulated_distance + segment_length >= target_spacing:
            ratio = (target_spacing - accumulated_distance) / segment_length
            new_x = int(pt1[0] + ratio * (pt2[0] - pt1[0]))
            new_y = int(pt1[1] + ratio * (pt2[1] - pt1[1]))
            new_point = (new_x, new_y)
            new_contour.append(new_point)
            accumulated_distance = 0
            pt1 = new_point
            segment_length = np.sqrt((pt2[0] - pt1[0]) ** 2 + (pt2[1] - pt1[1]) ** 2)

        accumulated_distance += segment_length
        current_point = pt2

    # Ensure the contour is closed by adding the first point at the end
    if new_contour[0] != new_contour[-1]:
        new_contour.append(new_contour[0])

    return np.array(new_contour, dtype=np.int32).reshape((-1, 1, 2))









import cv2
import numpy as np

def calculate_angle(pt1, pt2, pt3):
    # Calculate vectors
    v1 = np.array([pt2[0] - pt1[0], pt2[1] - pt1[1]])
    v2 = np.array([pt3[0] - pt2[0], pt3[1] - pt2[1]])

    # Calculate the angle between the vectors in degrees
    angle = np.degrees(np.arctan2(v2[1], v2[0]) - np.arctan2(v1[1], v1[0]))
    
    # Normalize angle to be within [0, 360)
    angle = angle % 360
    if angle < 0:
        angle += 360

    return angle

def adjust_point_for_angle(pt1, pt2, pt3, target_angle, weight=0.05):
    # Calculate the current angle
    current_angle = calculate_angle(pt1, pt2, pt3)

    # Calculate the angle difference
    angle_diff = (target_angle - current_angle) % 360
    if angle_diff > 180:
        angle_diff -= 360  # Adjust for the shortest rotation direction

    # Apply a small weight to the angle difference to make the adjustment smaller
    angle_diff *= weight

    # Calculate the adjustment needed to the third point
    length = np.linalg.norm(np.array(pt3) - np.array(pt2))
    adjusted_angle = np.degrees(np.arctan2(pt3[1] - pt2[1], pt3[0] - pt2[0])) + angle_diff

    adjusted_x = int(pt2[0] + length * np.cos(np.radians(adjusted_angle)))
    adjusted_y = int(pt2[1] + length * np.sin(np.radians(adjusted_angle)))

    return (adjusted_x, adjusted_y)

def relax_contour(contour, iterations=50, weight=0.05):
    for _ in range(iterations):
        for i in range(1, len(contour) - 1):
            pt1 = contour[i - 1][0]
            pt2 = contour[i][0]
            pt3 = contour[i + 1][0]

            # Find the closest multiple of 45 degrees
            current_angle = calculate_angle(pt1, pt2, pt3)
            closest_multiple_45 = round(current_angle / 45) * 45

            # Adjust the point to meet the angle condition with a smaller step (slower relaxation)
            contour[i + 1][0] = adjust_point_for_angle(pt1, pt2, pt3, closest_multiple_45, weight)

    return contour

def main(image_path):
    # Load the image
    image = cv2.imread(image_path)
    
    # Detect edges and find contour
    edges = detect_edges(image)
    contour = find_contour_edges(edges)
    
    # Calculate the total length of the contour (L)
    L = calculate_contour_length(contour)
    
    # Scale the contour
    scale_factor = round(L / 100) * 100 / L
    scaled_contour = scale_contour(contour, scale_factor)
    
    # Create a new contour with evenly spaced vertices along the scaled contour
    evenly_spaced_contour = create_evenly_spaced_contour(scaled_contour, calculate_contour_length(scaled_contour))
    
    # Perform relaxation to adjust angles to multiples of 45 degrees, with slower convergence
    relaxed_contour = relax_contour(evenly_spaced_contour, iterations=100, weight=0.02)
    
    # Draw the relaxed contour on the image
    image_with_contour = image.copy()
    cv2.drawContours(image_with_contour, [relaxed_contour], -1, (0, 255, 0), 2)
    
    # Draw circles at each vertex of the relaxed contour
    for vertex in relaxed_contour:
        cv2.circle(image_with_contour, (vertex[0][0], vertex[0][1]), 5, (0, 0, 255), -1)
    
    # Display the image with the new contour and circles at vertices
    cv2.imshow("Relaxed Contour with Vertices", image_with_contour)
    cv2.waitKey(0)
    cv2.destroyAllWindows()

# Example usage
main("image.png")
