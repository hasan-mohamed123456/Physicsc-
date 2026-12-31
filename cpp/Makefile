CXX := g++
CXXFLAGS := -std=c++17 -O2 -Wall -Wextra -Wpedantic -Iinclude
TARGET := build/physics_lab
SRCS := src/main.cpp src/physics_engine.cpp src/laws_tutor.cpp src/curriculum_data.cpp
OBJS := $(patsubst src/%.cpp,build/%.o,$(SRCS))

.PHONY: all clean test run

all: $(TARGET)

$(TARGET): $(OBJS)
	@mkdir -p build
	$(CXX) $(CXXFLAGS) -o $@ $^

build/%.o: src/%.cpp
	@mkdir -p build
	$(CXX) $(CXXFLAGS) -c $< -o $@

test: $(TARGET)
	./$(TARGET) --test

run: $(TARGET)
	./$(TARGET)

clean:
	rm -rf build
