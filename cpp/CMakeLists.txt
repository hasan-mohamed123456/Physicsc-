cmake_minimum_required(VERSION 3.16)
project(PhysicsLabCpp VERSION 1.2.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

add_library(physics_lab_core STATIC
    src/physics_engine.cpp
    src/laws_tutor.cpp
    src/curriculum_data.cpp
)

target_include_directories(physics_lab_core PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/include
)

add_executable(physics_lab src/main.cpp)
target_link_libraries(physics_lab PRIVATE physics_lab_core)

if(MSVC)
    target_compile_options(physics_lab_core PRIVATE /W4 /utf-8)
    target_compile_options(physics_lab PRIVATE /W4 /utf-8)
else()
    target_compile_options(physics_lab_core PRIVATE -Wall -Wextra -Wpedantic)
    target_compile_options(physics_lab PRIVATE -Wall -Wextra -Wpedantic)
endif()
