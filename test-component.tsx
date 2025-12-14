import React, { useState, useEffect, useCallback, useMemo } from 'react';

const TestComponent = () => {
  const [count, setCount] = useState(0);
  const [name, setName] = useState('');

  // 普通函数
  function handleClick() {
    setCount(count + 1);
  }

  // 箭头函数
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setName(e.target.value);
  };

  // 异步箭头函数
  const fetchData = async () => {
    const response = await fetch('https://api.example.com/data');
    const data = await response.json();
    console.log(data);
  };

  // useEffect Hook
  useEffect(() => {
    console.log('Component mounted');
    return () => {
      console.log('Component unmounted');
    };
  }, []);

  // useCallback Hook
  const memoizedCallback = useCallback(() => {
    console.log('Memoized callback called');
  }, [count]);

  // useMemo Hook
  const memoizedValue = useMemo(() => {
    return count * 2;
  }, [count]);

  // 嵌套组件
  const NestedComponent = () => {
    return <div>Nested Component</div>;
  };

  // 另一个嵌套组件
  const AnotherNestedComponent = () => {
    const nestedFunction = () => {
      console.log('Nested function');
    };

    return (
      <div>
        Another Nested Component
        <button onClick={nestedFunction}>Call Nested Function</button>
      </div>
    );
  };

  return (
    <div>
      <h1>Test Component</h1>
      <p>Count: {count}</p>
      <p>Memoized Value: {memoizedValue}</p>
      <button onClick={handleClick}>Increment</button>
      <input
        type="text"
        value={name}
        onChange={handleNameChange}
        placeholder="Enter name"
      />
      <button onClick={fetchData}>Fetch Data</button>
      <button onClick={memoizedCallback}>Call Memoized Callback</button>
      <NestedComponent />
      <AnotherNestedComponent />
    </div>
  );
};

export default TestComponent;